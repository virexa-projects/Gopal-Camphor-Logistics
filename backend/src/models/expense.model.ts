import { Schema, model, Document } from "mongoose";

export const EXPENSE_TYPES = ["Petrol", "Tea / food", "Other"] as const;
export type ExpenseType = (typeof EXPENSE_TYPES)[number];

export const EXPENSE_STATUSES = ["pending", "approved", "rejected"] as const;
export type ExpenseStatus = (typeof EXPENSE_STATUSES)[number];

export interface IExpense extends Document {
  staffId: string;
  staffName: string;
  type: ExpenseType;
  amount: number;
  date: string; // YYYY-MM-DD
  remark?: string;
  photo?: string;
  status: ExpenseStatus;
  approvedBy?: string;
  approvedAt?: Date;
  rejectionReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

const expenseSchema = new Schema<IExpense>(
  {
    staffId: {
      type: String,
      required: [true, "Staff ID is required"],
      index: true,
      trim: true,
    },
    staffName: {
      type: String,
      required: [true, "Staff name is required"],
      trim: true,
    },
    type: {
      type: String,
      enum: EXPENSE_TYPES,
      required: [true, "Expense type is required"],
      index: true,
    },
    amount: {
      type: Number,
      required: [true, "Amount is required"],
      min: [1, "Expense amount must be at least 1"],
    },
    date: {
      type: String,
      required: [true, "Expense date is required"],
      match: [/^\d{4}-\d{2}-\d{2}$/, "Date must follow YYYY-MM-DD format"],
      index: true,
    },
    remark: {
      type: String,
      trim: true,
      maxlength: [500, "Remark cannot exceed 500 characters"],
      default: "",
    },
    photo: {
      type: String,
      trim: true,
      default: "",
    },
    status: {
      type: String,
      enum: EXPENSE_STATUSES,
      default: "pending",
      index: true,
    },
    approvedBy: {
      type: String,
      trim: true,
      default: "",
    },
    approvedAt: {
      type: Date,
    },
    rejectionReason: {
      type: String,
      trim: true,
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

// High performance compound indexes for fast date-range and employee queries (Rule 10)
expenseSchema.index({ date: -1, staffId: 1 });
expenseSchema.index({ status: 1, date: -1 });
expenseSchema.index({ staffId: 1, date: -1 });

export const Expense = model<IExpense>("Expense", expenseSchema);
