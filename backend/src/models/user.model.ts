import { Schema, model, Document } from "mongoose";

export const USER_ROLES = ["admin", "marketing", "shop", "agency", "account"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const USER_STATUSES = ["active", "inactive"] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export interface IUser extends Document {
  staffId?: string;
  phone: string;
  password: string;
  name?: string;
  companyName?: string;
  email?: string;
  gstin?: string;
  tagline?: string;
  role: UserRole;
  address?: string;
  city?: string;
  photo?: string;
  state?: string;
  stateCode?: string;
  district?: string;
  pan?: string;
  status: UserStatus;
  /** When set and in the future, the next passkey registration is auto-approved (admin "authorize replacement"). */
  deviceEnrollmentOpenUntil?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    staffId: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
      index: true, // Direct index for O(1) staffId lookup
    },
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
    companyName: {
      type: String,
      trim: true,
      default: "Gopal Karpooram",
    },
    email: {
      type: String,
      trim: true,
      default: "",
    },
    gstin: {
      type: String,
      trim: true,
      default: "",
    },
    tagline: {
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
    address: {
      type: String,
      trim: true,
      default: "",
    },
    city: {
      type: String,
      trim: true,
      default: "",
    },
    photo: {
      type: String,
      trim: true,
      default: "",
    },
    state: {
      type: String,
      trim: true,
      default: "",
      index: true,
    },
    stateCode: {
      type: String,
      trim: true,
      default: "33",
    },
    district: {
      type: String,
      trim: true,
      default: "",
      index: true,
    },
    pan: {
      type: String,
      trim: true,
      default: "",
    },
    status: {
      type: String,
      enum: {
        values: USER_STATUSES,
        message: "{VALUE} is not a valid status",
      },
      default: "active",
      index: true,
    },
    deviceEnrollmentOpenUntil: {
      type: Date,
      default: null,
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

// Compound indexes for high-speed indexed pagination and filtered queries (Rule 10)
userSchema.index({ role: 1, status: 1, createdAt: -1 });
userSchema.index({ status: 1, createdAt: -1 });
userSchema.index({ name: "text", phone: "text", staffId: "text" });

export const User = model<IUser>("User", userSchema);
