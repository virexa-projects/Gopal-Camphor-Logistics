import mongoose, { ClientSession } from "mongoose";

let transactionsSupported: boolean | null = null;

/**
 * Runs `work` inside a MongoDB transaction when the deployment supports it (replica set / Atlas).
 *
 * The production VPS runs a standalone mongod, which cannot do transactions. In that case `work`
 * runs without a session; callers MUST therefore be written so that each step is individually
 * safe (conditional `findOneAndUpdate` on the expected current status + unique partial indexes),
 * with a compensating action on failure. Transactions are an extra layer, not the only guard.
 */
export async function withOptionalTransaction<T>(
  work: (session: ClientSession | undefined) => Promise<T>
): Promise<T> {
  if (transactionsSupported === false) return work(undefined);

  const session = await mongoose.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    transactionsSupported = true;
    return result;
  } catch (err: any) {
    const msg = String(err?.message || "");
    // Standalone servers reject transactions with code 20 / "Transaction numbers are only allowed..."
    if (err?.code === 20 || /Transaction numbers are only allowed|replica set/i.test(msg)) {
      transactionsSupported = false;
      return work(undefined);
    }
    throw err;
  } finally {
    await session.endSession();
  }
}
