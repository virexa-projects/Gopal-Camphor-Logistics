import { User } from "../models/user.model.js";

/**
 * Generates the next sequential unique Employee Code (EMP-001, EMP-002, etc.).
 * Strictly starts at EMP-001 with 3-digit zero-padding format and collision prevention (Rule 10).
 */
export async function generateNextStaffId(): Promise<string> {
  const users = await User.find({ staffId: { $regex: /^EMP-\d+$/i } })
    .sort({ createdAt: -1, _id: -1 })
    .limit(500)
    .select("staffId")
    .lean();

  const existingNums = new Set<number>();
  let maxBelow1000 = 0;

  for (const u of users) {
    if (u.staffId) {
      const match = u.staffId.match(/^EMP-(\d+)$/i);
      if (match && match[1]) {
        const num = parseInt(match[1], 10);
        if (!isNaN(num)) {
          existingNums.add(num);
          if (num < 1000 && num > maxBelow1000) {
            maxBelow1000 = num;
          }
        }
      }
    }
  }

  // Strictly start from EMP-001 or increment sequentially
  let candidateNum = maxBelow1000 > 0 ? maxBelow1000 + 1 : 1;
  while (
    existingNums.has(candidateNum) ||
    (await User.exists({ staffId: `EMP-${String(candidateNum).padStart(3, "0")}` }))
  ) {
    candidateNum++;
  }

  return `EMP-${String(candidateNum).padStart(3, "0")}`;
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

