import { Schema, model, Document } from "mongoose";

export const ORDER_STATUSES = ["pending", "approved", "rejected", "submitted", "processing", "completed", "cancelled"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_TYPES = ["order", "visit"] as const;
export type OrderType = (typeof ORDER_TYPES)[number];

export interface IOrderLine {
  productId: string;
  code?: string | undefined;
  productNo?: string | undefined;
  category?: string | undefined;
  name: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  gstRate: number;
  lineTotal: number;
  specification?: string | undefined;
}

export interface IOrder extends Document {
  orderNumber: string;
  shareToken?: string | undefined;
  staffId: string;
  staffName: string;
  date: string;
  storeId: string;
  storeName: string;
  state: string;
  district: string;
  city: string;
  area: string;
  agency: string;
  orderType?: OrderType | undefined;
  lines: IOrderLine[];
  subtotal: number;
  discount: number;
  camphorDiscount?: number | undefined;
  otherDiscount?: number | undefined;
  camphorDiscountRate?: number | undefined;
  otherDiscountRate?: number | undefined;
  couponDiscount?: number | undefined;
  gst: number;
  roundOff?: number | undefined;
  total: number;
  couponCode?: string | undefined;
  couponTitle?: string | undefined;
  discountType?: "percent" | "flat" | undefined;
  discountValue?: number | undefined;
  discountDetails?: {
    code?: string | undefined;
    title?: string | undefined;
    type?: "percent" | "flat" | undefined;
    value?: number | undefined;
    amount: number;
    camphorDiscount?: number | undefined;
    otherDiscount?: number | undefined;
    camphorDiscountRate?: number | undefined;
    otherDiscountRate?: number | undefined;
    couponDiscount?: number | undefined;
    subtotalBeforeDiscount: number;
    netSubtotal: number;
    appliedAt?: string | undefined;
  } | undefined;
  remark?: string | undefined;
  status: OrderStatus;
  approvedBy?: string | undefined;
  approvedAt?: Date | undefined;
  rejectionReason?: string | undefined;
  // High accuracy GPS Proof of Visit
  visitLocation?: string | undefined;
  latitude?: number | undefined;
  longitude?: number | undefined;
  accuracy?: number | undefined;
  mapsUrl?: string | undefined;
  createdAt: Date;
  updatedAt: Date;
}

const orderLineSchema = new Schema<IOrderLine>(
  {
    productId: { type: String, required: true, trim: true },
    code: { type: String, trim: true, default: "" },
    productNo: { type: String, trim: true, default: "" },
    category: { type: String, trim: true, default: "" },
    name: { type: String, required: true, trim: true },
    unit: { type: String, required: true, default: "pack" },
    quantity: { type: Number, required: true, min: 0.1 },
    unitPrice: { type: Number, required: true, min: 0 },
    gstRate: { type: Number, required: true, min: 0, default: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
    specification: { type: String, trim: true, maxlength: 500, default: "" },
  },
  { _id: false }
);

const orderSchema = new Schema<IOrder>(
  {
    orderNumber: {
      type: String,
      required: [true, "Order number is required"],
      unique: true,
      trim: true,
      index: true, // Direct index for O(1) order lookup
    },
    shareToken: {
      type: String,
      trim: true,
      index: true, // Unguessable token for shared WhatsApp invoice/Excel links
    },
    staffId: {
      type: String,
      required: [true, "Staff ID is required"],
      trim: true,
      index: true, // Fast filter by marketing person
    },
    staffName: {
      type: String,
      required: [true, "Staff name is required"],
      trim: true,
    },
    date: {
      type: String,
      required: [true, "Order date is required"],
      trim: true,
      index: true,
    },
    storeId: {
      type: String,
      required: [true, "Store ID is required"],
      trim: true,
      index: true,
    },
    storeName: {
      type: String,
      required: [true, "Store name is required"],
      trim: true,
      index: true,
    },
    state: { type: String, trim: true, default: "" },
    district: { type: String, trim: true, default: "" },
    city: { type: String, trim: true, default: "", index: true },
    area: { type: String, trim: true, default: "" },
    agency: { type: String, trim: true, default: "All agencies", index: true },
    orderType: {
      type: String,
      enum: ORDER_TYPES,
      default: "order",
      index: true,
    },
    lines: {
      type: [orderLineSchema],
      required: [true, "Order lines are required"],
      default: [],
      validate: [
        function (this: IOrder, v: IOrderLine[]) {
          return this.orderType === "visit" || v.length > 0;
        },
        "Order must contain at least one product",
      ],
    },
    subtotal: { type: Number, required: true, min: 0, default: 0 },
    discount: { type: Number, required: true, min: 0, default: 0 },
    camphorDiscount: { type: Number, min: 0, default: 0 },
    otherDiscount: { type: Number, min: 0, default: 0 },
    camphorDiscountRate: { type: Number, min: 0, max: 100 },
    otherDiscountRate: { type: Number, min: 0, max: 100 },
    couponDiscount: { type: Number, min: 0, default: 0 },
    gst: { type: Number, required: true, min: 0, default: 0 },
    roundOff: { type: Number, default: 0 },
    total: { type: Number, required: true, min: 0, default: 0 },
    couponCode: { type: String, trim: true },
    couponTitle: { type: String, trim: true },
    discountType: { type: String, enum: ["percent", "flat"] },
    discountValue: { type: Number, min: 0 },
    discountDetails: {
      code: { type: String, trim: true },
      title: { type: String, trim: true },
      type: { type: String, enum: ["percent", "flat"] },
      value: { type: Number, min: 0 },
      amount: { type: Number, min: 0 },
      camphorDiscount: { type: Number, min: 0, default: 0 },
      otherDiscount: { type: Number, min: 0, default: 0 },
      camphorDiscountRate: { type: Number, min: 0, max: 100 },
      otherDiscountRate: { type: Number, min: 0, max: 100 },
      couponDiscount: { type: Number, min: 0, default: 0 },
      subtotalBeforeDiscount: { type: Number, min: 0 },
      netSubtotal: { type: Number, min: 0 },
      appliedAt: { type: String },
    },
    remark: { type: String, trim: true, default: "" },
    status: {
      type: String,
      enum: {
        values: ORDER_STATUSES,
        message: "{VALUE} is not a valid order status",
      },
      default: "pending",
      index: true,
    },
    approvedBy: { type: String, trim: true },
    approvedAt: { type: Date },
    rejectionReason: { type: String, trim: true },
    // GPS Visit Coordinates
    visitLocation: { type: String, trim: true, default: "" },
    latitude: { type: Number },
    longitude: { type: Number },
    accuracy: { type: Number },
    mapsUrl: { type: String, trim: true },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// High-performance compound indexes for 1M+ Records Scalability (Rule 10)
orderSchema.index({ createdAt: -1, orderNumber: -1 });
orderSchema.index({ staffId: 1, createdAt: -1, orderNumber: -1 });
orderSchema.index({ staffId: 1, date: -1 });
orderSchema.index({ storeId: 1, createdAt: -1 });
orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ date: -1, createdAt: -1 });
orderSchema.index({ city: 1, createdAt: -1 });
orderSchema.index({ storeName: 1, createdAt: -1 });

export const Order = model<IOrder>("Order", orderSchema);
