import mongoose, { Schema, Document } from "mongoose";

export interface ICoupon extends Document {
  code: string;
  title: string;
  minOrder: number;
  maxOrder?: number | null;
  type: "percent" | "flat";
  value: number;
  maxDiscount?: number | null;
  validFrom?: string | undefined;
  validTill?: string | undefined;
  agencies: string[];
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const couponSchema = new Schema<ICoupon>(
  {
    code: {
      type: String,
      required: [true, "Coupon code is required"],
      unique: true,
      trim: true,
      uppercase: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, "Coupon title is required"],
      trim: true,
    },
    minOrder: {
      type: Number,
      required: [true, "Minimum order subtotal is required"],
      min: [0, "Minimum order must be at least 0"],
      default: 0,
      index: true,
    },
    maxOrder: {
      type: Number,
      default: null,
    },
    type: {
      type: String,
      enum: {
        values: ["percent", "flat"],
        message: "{VALUE} is not a valid discount type",
      },
      required: [true, "Discount type is required"],
      default: "percent",
    },
    value: {
      type: Number,
      required: [true, "Discount value is required"],
      min: [0, "Discount value must be at least 0"],
    },
    maxDiscount: {
      type: Number,
      default: null,
    },
    validFrom: {
      type: String,
      trim: true,
    },
    validTill: {
      type: String,
      trim: true,
    },
    agencies: {
      type: [String],
      default: [],
    },
    active: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: Record<string, any>) => {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

// High performance compound indexes for 1M+ query scalability (Rule 10)
couponSchema.index({ active: 1, minOrder: 1 });
couponSchema.index({ minOrder: 1, createdAt: -1 });
couponSchema.index({ active: 1, minOrder: 1, createdAt: -1 });
couponSchema.index({ code: 1, active: 1 });
couponSchema.index({ agencies: 1, active: 1 });
couponSchema.index({ type: 1, active: 1 });

export const Coupon = mongoose.models.Coupon || mongoose.model<ICoupon>("Coupon", couponSchema);
