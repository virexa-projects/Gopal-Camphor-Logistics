import { Router } from "express";
import { authenticate, requireRole } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import {
  createExpenseSchema,
  updateExpenseStatusSchema,
} from "../schemas/expense.schema.js";
import {
  createExpense,
  getExpenses,
  updateExpenseStatus,
  deleteExpense,
} from "../controllers/expense.controller.js";

const router = Router();

// Create new expense (field staff or admin)
router.post("/", authenticate, validateBody(createExpenseSchema), createExpense);

// Get expenses with date-range, employee filter, and status filter
router.get("/", authenticate, getExpenses);

// Admin-only approval or rejection of expenses (Rule 8)
router.patch(
  "/:id/status",
  authenticate,
  requireRole("admin"),
  validateBody(updateExpenseStatusSchema),
  updateExpenseStatus
);

// Delete expense
router.delete("/:id", authenticate, deleteExpense);

export default router;
