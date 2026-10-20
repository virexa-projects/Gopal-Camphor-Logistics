import { Request, Response } from "express";
import { Expense } from "../models/expense.model.js";
import { User } from "../models/user.model.js";
import {
  CreateExpenseInput,
  UpdateExpenseStatusInput,
  expenseQuerySchema,
  ExpenseQueryInput,
} from "../schemas/expense.schema.js";
import {
  broadcastNewExpense,
  broadcastExpenseStatusUpdated,
} from "../websocket.js";

/**
 * POST /api/expenses
 * Create a new field expense record with receipt and metadata (Rule 8).
 */
export async function createExpense(req: Request, res: Response): Promise<void> {
  try {
    const input = req.body as CreateExpenseInput;
    const authUser = req.user;

    if (!authUser) {
      res.status(401).json({ success: false, message: "Authentication required" });
      return;
    }

    // Resolve staff name and human-readable staffId
    const userDoc = await User.findById(authUser.id).select("name phone staffId").lean();
    const staffName = userDoc?.name || authUser.phone || "Field Staff";
    const staffId = userDoc?.staffId || `STF-${String(authUser.id).slice(-4).toUpperCase()}`;

    const newExpense = await Expense.create({
      staffId,
      staffName,
      type: input.type,
      amount: Math.round(input.amount * 100) / 100,
      date: input.date,
      remark: input.remark || "",
      photo: input.photo || "",
      status: "pending",
    });

    // Notify active Admin Panel listeners via WebSocket
    try {
      broadcastNewExpense(newExpense);
    } catch (wsErr) {
      console.warn("[Expense Controller] WebSocket broadcast notice:", wsErr);
    }

    res.status(201).json({
      success: true,
      message: "Expense logged successfully",
      data: newExpense,
    });
  } catch (error) {
    console.error("[Expense Controller] createExpense error:", error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : "Failed to log expense",
    });
  }
}

/**
 * GET /api/expenses
 * High-performance indexed pagination for 1M+ expense records (Rule 10).
 * Defaults to current month for admin if date range not specified.
 */
export async function getExpenses(req: Request, res: Response): Promise<void> {
  try {
    const authUser = req.user;
    if (!authUser) {
      res.status(401).json({ success: false, message: "Authentication required" });
      return;
    }

    const parseRes = expenseQuerySchema.safeParse(req.query);
    const queryParams: ExpenseQueryInput = parseRes.success
      ? parseRes.data
      : { page: 1, limit: 20 };

    const { page, limit, search, staffId, type, status, from, to } = queryParams;

    const filter: Record<string, unknown> = {};

    // Non-admin staff can only view their own expenses
    if (authUser.role !== "admin") {
      filter["staffId"] = authUser.id;
    } else if (staffId && staffId !== "all") {
      filter["$or"] = [
        { staffId: staffId },
        { staffName: { $regex: staffId, $options: "i" } },
      ];
    }

    if (type && type !== "all") {
      filter["type"] = type;
    }

    if (status && status !== "all") {
      filter["status"] = status;
    }

    // Date range filter
    if (from || to) {
      const dateFilter: Record<string, string> = {};
      if (from) dateFilter["$gte"] = from;
      if (to) dateFilter["$lte"] = to;
      filter["date"] = dateFilter;
    }

    if (search) {
      filter["$or"] = [
        { staffName: { $regex: search, $options: "i" } },
        { remark: { $regex: search, $options: "i" } },
        { type: { $regex: search, $options: "i" } },
      ];
    }

    const skip = (page - 1) * limit;

    const [expenses, total] = await Promise.all([
      Expense.find(filter)
        .sort({ date: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Expense.countDocuments(filter),
    ]);

    const totalPages = Math.ceil(total / limit);

    // Enrich existing expenses where staffId was saved as a 24-char ObjectId
    const objectIdStrings = expenses
      .map((e) => e.staffId)
      .filter((id): id is string => typeof id === "string" && /^[0-9a-fA-F]{24}$/.test(id));

    let userMap = new Map<string, string>();
    if (objectIdStrings.length > 0) {
      const users = await User.find({ _id: { $in: objectIdStrings } })
        .select("_id staffId")
        .lean();
      userMap = new Map(users.map((u) => [String(u._id), u.staffId || ""]));
    }

    const sanitizedExpenses = expenses.map((e) => {
      const mappedCode = userMap.get(String(e.staffId));
      return {
        ...e,
        id: e._id,
        staffId: mappedCode || (/^[0-9a-fA-F]{24}$/.test(e.staffId) ? "—" : e.staffId),
      };
    });

    res.json({
      success: true,
      data: sanitizedExpenses,
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
    });
  } catch (error) {
    console.error("[Expense Controller] getExpenses error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to retrieve expenses",
    });
  }
}

/**
 * PATCH /api/expenses/:id/status
 * Admin-only approval or rejection of an expense record.
 * Broadcasts status update via WebSocket so the employee sees it in real-time.
 */
export async function updateExpenseStatus(req: Request, res: Response): Promise<void> {
  try {
    const authUser = req.user;
    if (!authUser || authUser.role !== "admin") {
      res.status(403).json({ success: false, message: "Forbidden: Admin approval required" });
      return;
    }

    const { id } = req.params;
    const { status, rejectionReason } = req.body as UpdateExpenseStatusInput;

    const adminDoc = await User.findById(authUser.id).select("name phone").lean();
    const adminName = adminDoc?.name || authUser.phone || "Admin";

    const updatedExpense = await Expense.findByIdAndUpdate(
      id,
      {
        status,
        approvedBy: status === "approved" ? adminName : undefined,
        approvedAt: status === "approved" ? new Date() : undefined,
        rejectionReason: status === "rejected" ? rejectionReason || "Rejected by admin" : undefined,
      },
      { new: true }
    ).lean();

    if (!updatedExpense) {
      res.status(404).json({ success: false, message: "Expense record not found" });
      return;
    }

    // Broadcast status change immediately to both the employee and admin dashboards
    try {
      broadcastExpenseStatusUpdated(updatedExpense);
    } catch (wsErr) {
      console.warn("[Expense Controller] WebSocket broadcast notice:", wsErr);
    }

    res.json({
      success: true,
      message: `Expense marked as ${status}`,
      data: updatedExpense,
    });
  } catch (error) {
    console.error("[Expense Controller] updateExpenseStatus error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update expense status",
    });
  }
}

/**
 * DELETE /api/expenses/:id
 * Delete an expense record (creator if pending, or admin).
 */
export async function deleteExpense(req: Request, res: Response): Promise<void> {
  try {
    const authUser = req.user;
    if (!authUser) {
      res.status(401).json({ success: false, message: "Authentication required" });
      return;
    }

    const { id } = req.params;
    const expense = await Expense.findById(id);

    if (!expense) {
      res.status(404).json({ success: false, message: "Expense not found" });
      return;
    }

    // Non-admin staff cannot delete an expense once it has been approved or rejected
    if (authUser.role !== "admin") {
      if (expense.staffId !== authUser.id) {
        res.status(403).json({ success: false, message: "Not authorized to delete this expense" });
        return;
      }
      if (expense.status !== "pending") {
        res.status(400).json({ success: false, message: "Cannot delete an approved or rejected expense" });
        return;
      }
    }

    await Expense.findByIdAndDelete(id);

    res.json({
      success: true,
      message: "Expense deleted successfully",
    });
  } catch (error) {
    console.error("[Expense Controller] deleteExpense error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete expense",
    });
  }
}
