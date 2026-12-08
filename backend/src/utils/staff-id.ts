import { User } from "../models/user.model.js";
import { allocateNextSequence } from "./counter.js";

async function resolveCurrentMaxStaffSeq(): Promise<number> {
  const users = await User.find({ staffId: { $regex: /^EMP-\d+$/i } })
    .select("staffId")
    .lean();

  let maxBelow1000 = 0;
  for (const u of users) {
    if (u.staffId) {
      const match = u.staffId.match(/^EMP-(\d+)$/i);
      if (match?.[1]) {
        const num = parseInt(match[1], 10);
        if (!isNaN(num) && num < 1000 && num > maxBelow1000) {
          maxBelow1000 = num;
        }
      }
    }
  }
  return maxBelow1000;
}

/**
 * Generates the next sequential unique Employee Code (EMP-001, EMP-002, etc.)
 * using an atomic MongoDB counter with collision fallback (Rule 10).
 */
export async function generateNextStaffId(): Promise<string> {
  for (let i = 0; i < 15; i++) {
    const seq = await allocateNextSequence("staff_emp", resolveCurrentMaxStaffSeq);
    const candidate = `EMP-${String(seq).padStart(3, "0")}`;
    const exists = await User.exists({ staffId: candidate });
    if (!exists) {
      return candidate;
    }
  }

  return `EMP-${String(await allocateNextSequence("staff_emp", resolveCurrentMaxStaffSeq)).padStart(3, "0")}`;
}

/**
 * Ensures an existing User record has a persisted Employee Code (`staffId`).
 * Costs zero DB queries when `currentStaffId` is already present (Rule 10).
 */
export async function ensureUserStaffId(
  userId: string,
  currentStaffId?: string | null
): Promise<string> {
  if (currentStaffId && currentStaffId.trim()) {
    return currentStaffId.trim();
  }

  const nextId = await generateNextStaffId();
  const updated = await User.findOneAndUpdate(
    {
      _id: userId,
      $or: [{ staffId: { $exists: false } }, { staffId: "" }, { staffId: null }],
    },
    { $set: { staffId: nextId } },
    { new: true }
  )
    .select("staffId")
    .lean();

  if (updated?.staffId) {
    return updated.staffId;
  }

  const fresh = await User.findById(userId).select("staffId").lean();
  return fresh?.staffId || nextId;
}

/**
 * One-time startup backfill for legacy User documents missing `staffId`, keeping GET endpoints read-only.
 */
export async function backfillMissingStaffIds(): Promise<void> {
  const missing = await User.find({
    $or: [{ staffId: { $exists: false } }, { staffId: "" }, { staffId: null }],
  })
    .select("_id staffId")
    .sort({ createdAt: 1 })
    .lean();

  for (const user of missing) {
    await ensureUserStaffId(user._id.toString(), user.staffId);
  }
}

