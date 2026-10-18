import { Schema, model, Document } from "mongoose";

export const USER_ROLES = ["admin", "marketing", "shop", "agency", "account"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export interface IUser extends Document {
  phone: string;
  password: string;
  name?: string;
  role: UserRole;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    phone: {
      type: String,
      required: [true, "Phone number is required"],
      unique: true,
      trim: true,
      index: true, // Primary index for instant O(1) lookups at 1M+ records scale
    },
    password: {
      type: String,
      required: [true, "Password is required"],
      select: false, // Don't expose password hash by default in queries
    },
    name: {
      type: String,
      trim: true,
      default: "",
    },
    role: {
      type: String,
      enum: {
        values: USER_ROLES,
        message: "{VALUE} is not a valid user role",
      },
      default: "marketing",
      index: true, // Indexed for fast role-based authorization queries
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, any>) {
        ret.id = ret._id;
        delete ret._id;
        delete ret.__v;
        delete ret.password;
        return ret;
      },
    },
  }
);

// Compound index for efficient sorting and lookup
userSchema.index({ role: 1, createdAt: -1 });

export const User = model<IUser>("User", userSchema);
