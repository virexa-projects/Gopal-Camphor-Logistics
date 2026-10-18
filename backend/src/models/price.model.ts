import mongoose, { Schema, Document } from "mongoose";

export interface IPrice extends Document {
  productId: string;
  state: string;
  district: string;
  agency: string;
  amount: number;
  gstRate: number;
  createdAt: Date;
  updatedAt: Date;
}

const priceSchema = new Schema<IPrice>(
  {
    productId: {
      type: String,
      required: [true, "Product ID is required"],
      trim: true,
      index: true,
    },
    state: {
      type: String,
      required: [true, "State is required"],
      trim: true,
      index: true,
    },
    district: {
      type: String,
      trim: true,
      default: "All districts",
      index: true,
    },
    agency: {
      type: String,
      trim: true,
      default: "All agencies",
      index: true,
    },
    amount: {
      type: Number,
      required: [true, "Price amount is required"],
      min: [0, "Amount must be a positive number"],
    },
    gstRate: {
      type: Number,
      default: 0,
      min: [0, "GST rate must be at least 0%"],
      max: [100, "GST rate cannot exceed 100%"],
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: Record<string, any>) => {
        ret.id = ret._id.toString();
        delete ret.__v;
        return ret;
      },
    },
  }
);

// High-performance compound unique index (Rule 10)
// Prevents duplicate price rules for the same product, state, district, and agency
priceSchema.index(
  { productId: 1, state: 1, district: 1, agency: 1 },
  { unique: true }
);

// Fast compound filter index for regional price lookups
priceSchema.index({ state: 1, district: 1, agency: 1 });

export const Price = mongoose.model<IPrice>("Price", priceSchema);
