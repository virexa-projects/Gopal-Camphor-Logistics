import mongoose, { Schema, Document } from "mongoose";

export interface ILocation extends Document {
  state: string;
  district?: string | null;
  city?: string | null;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const locationSchema = new Schema<ILocation>(
  {
    state: {
      type: String,
      required: [true, "State is required"],
      trim: true,
      index: true,
    },
    district: {
      type: String,
      trim: true,
      default: null,
      index: true,
    },
    city: {
      type: String,
      trim: true,
      default: null,
      index: true,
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

// High-performance compound indexes for 1M+ query scalability (Rule 10)
locationSchema.index({ state: 1, district: 1, city: 1 }, { unique: true });
locationSchema.index({ active: 1, state: 1, district: 1, city: 1 });
locationSchema.index({ state: 1, active: 1 });
locationSchema.index({ state: 1, district: 1, active: 1 });
locationSchema.index({ district: 1, active: 1 });
locationSchema.index({ city: 1, active: 1 });

export const Location =
  mongoose.models.Location || mongoose.model<ILocation>("Location", locationSchema);
