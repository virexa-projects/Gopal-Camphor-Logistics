import { Counter } from "../models/counter.model.js";

/**
 * Allocates the next atomic monotonically increasing sequence number using MongoDB $inc.
 * On first run, safely initializes the counter baseline with $setOnInsert so existing records
 * are never collided with, eliminating full-collection scans on 1M+ records (Rule 10).
 */
export async function allocateNextSequence(
  counterKey: string,
  resolveInitialMax: () => Promise<number>
): Promise<number> {
  const exists = await Counter.exists({ _id: counterKey });
  if (!exists) {
    const initialMax = await resolveInitialMax();
    await Counter.updateOne(
      { _id: counterKey },
      { $setOnInsert: { seq: initialMax } },
      { upsert: true }
    );
  }

  const updated = await Counter.findOneAndUpdate(
    { _id: counterKey },
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  ).lean();

  return updated?.seq ?? 1;
}

