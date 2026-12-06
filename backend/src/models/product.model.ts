import mongoose, { Schema, Document } from "mongoose";

export interface IProduct extends Document {
  name: string;
  code: string;
  productNo?: string;
  description: string;
  category: string;
  unit: string;
  pack?: string;
  basicRate: number;
  gstRate: number;
  image: string;
  images: string[];
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const productSchema = new Schema<IProduct>(
  {
    name: {
      type: String,
      required: [true, "Product name is required"],
      trim: true,
      maxlength: 120,
    },
    code: {
      type: String,
      required: [true, "Product code is required"],
      unique: true,
      trim: true,
      uppercase: true,
    },
    productNo: {
      type: String,
      trim: true,
      default: "",
    },
    description: {
      type: String,
      trim: true,
      default: "",
    },
    category: {
      type: String,
      required: [true, "Product category is required"],
      trim: true,
      index: true,
    },
    unit: {
      type: String,
      required: [true, "Unit or packaging specification is required"],
      trim: true,
    },
    pack: {
      type: String,
      trim: true,
      default: "",
    },
    basicRate: {
      type: Number,
      default: 0,
      min: [0, "Basic rate cannot be negative"],
    },
    gstRate: {
      type: Number,
      default: 0,
      min: [0, "GST rate must be at least 0%"],
      max: [100, "GST rate cannot exceed 100%"],
    },
    image: {
      type: String,
      required: [true, "Primary product image is required"],
      trim: true,
    },
    images: {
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
      transform: (_doc, ret: any) => {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

// High-Performance Database Indexes for 1M+ Records (Rule 10)
// Compound index for category filtering and active status
productSchema.index({ category: 1, active: 1 });
productSchema.index({ active: 1, createdAt: -1 });
productSchema.index({ active: 1, createdAt: 1 });
productSchema.index({ basicRate: 1 });

// Full-text search index for blazingly fast catalog search
productSchema.index({
  name: "text",
  category: "text",
  description: "text",
  code: "text",
  productNo: "text",
});

export const Product = mongoose.model<IProduct>("Product", productSchema);
