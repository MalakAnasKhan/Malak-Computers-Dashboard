"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/rbac";
import { toActionError, type ActionResult } from "@/lib/action-result";
import {
  createCapitalTransaction,
  createEquitySnapshot,
  createShareholder,
} from "@/lib/mutations";

function revalidateInvestorRoutes() {
  revalidatePath("/");
  revalidatePath("/investors");
}

export async function createCapitalTransactionAction(
  payload: unknown,
): Promise<ActionResult<{ id: string }>> {
  try {
    const admin = await requireAdmin();
    const tx = await createCapitalTransaction(admin, payload);
    revalidateInvestorRoutes();
    return { ok: true, data: { id: tx.id } };
  } catch (err) {
    return toActionError(err);
  }
}

export async function createShareholderAction(
  payload: unknown,
): Promise<ActionResult<{ id: string }>> {
  try {
    const admin = await requireAdmin();
    const sh = await createShareholder(admin, payload);
    revalidateInvestorRoutes();
    return { ok: true, data: { id: sh.id } };
  } catch (err) {
    return toActionError(err);
  }
}

export async function createEquitySnapshotAction(
  payload: unknown,
): Promise<ActionResult<{ id: string }>> {
  try {
    const admin = await requireAdmin();
    const snapshot = await createEquitySnapshot(admin, payload);
    revalidateInvestorRoutes();
    return { ok: true, data: { id: snapshot.id } };
  } catch (err) {
    return toActionError(err);
  }
}
