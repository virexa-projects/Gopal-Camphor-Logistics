import { Schema, model, Document } from "mongoose";

export const STORE_STATUSES = ["active", "inactive"] as const;
export type StoreStatus = (typeof STORE_STATUSES)[number];

export const STORE_TYPES = ["agency", "store"] as const;
export type StoreType = (typeof STORE_TYPES)[number];

export interface IStore extends Document {
  name: string;
  code?: string;
  city: string;
  state: string;
  area: string;
  district?: string;
  address?: string;
  contactPhone?: string;
  contactPhone2?: string;
  gst?: string;
  type: StoreType;
  status: StoreStatus;
  camphorDiscount?: number;
  otherDiscount?: number;
  createdAt: Date;
  updatedAt: Date;
}

const storeSchema = new Schema<IStore>(
  {
    name: {
      type: String,
      required: [true, "Store name is required"],
      trim: true,
      maxlength: [120, "Store name cannot exceed 120 characters"],
    },
    code: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
      index: true, // O(1) store code lookup
    },
    city: {
      type: String,
      required: [true, "City is required"],
      trim: true,
      index: true, // Indexed for city-based outlet grouping (Rule 10)
    },
    state: {
      type: String,
      required: [true, "State is required"],
      trim: true,
      index: true, // Indexed for state-wide pricing and territory filters
    },
    area: {
      type: String,
      required: [true, "Area / locality is required"],
      trim: true,
      index: true,
    },
    district: {
      type: String,
      trim: true,
      default: "",
    },
    address: {
      type: String,
      trim: true,
      default: "",
    },
    contactPhone: {
      type: String,
      trim: true,
      default: "",
    },
    contactPhone2: {
      type: String,
      trim: true,
      default: "",
    },
    gst: {
      type: String,
      trim: true,
      uppercase: true,
      default: "",
    },
    type: {
      type: String,
      enum: {
        values: STORE_TYPES,
        message: "{VALUE} is not a valid store type",
      },
      default: "store",
      index: true,
    },
    status: {
      type: String,
      enum: {
        values: STORE_STATUSES,
        message: "{VALUE} is not a valid store status",
      },
      default: "active",
      index: true,
    },
    camphorDiscount: {
      type: Number,
      default: 0,
      min: [0, "Camphor discount cannot be negative"],
      max: [100, "Camphor discount cannot exceed 100%"],
    },
    otherDiscount: {
      type: Number,
      default: 0,
      min: [0, "Other product discount cannot be negative"],
      max: [100, "Other product discount cannot exceed 100%"],
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, any>) {
        ret.id = ret._id;
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

// High-speed compound indexes for 1M+ scale queries (Rule 10)
storeSchema.index({ name: 1 });
storeSchema.index({ status: 1, type: 1, city: 1, state: 1, createdAt: -1 });
storeSchema.index({ name: "text", area: "text", city: "text", code: "text" });

export const Store = model<IStore>("Store", storeSchema);
