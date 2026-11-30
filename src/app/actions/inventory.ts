"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/rbac";
import { toActionError, type ActionResult } from "@/lib/action-result";
import {
  createInventoryBatch,
  deleteInventoryBatch,
  updateInventoryBatchStatus,
} from "@/lib/mutations";

function revalidateAllDashboardRoutes() {
  revalidatePath("/");
  revalidatePath("/inventory");
  revalidatePath("/sales");
  revalidatePath("/analytics");
  revalidatePath("/investors");
  revalidatePath("/expenses");
}

export async function createInventoryBatchAction(
  payload: unknown,
): Promise<ActionResult<{ id: string; batchCode: string }>> {
  try {
    const admin = await requireAdmin();
    const batch = await createInventoryBatch(admin, payload);
    revalidateAllDashboardRoutes();
    return { ok: true, data: { id: batch.id, batchCode: batch.batchCode } };
  } catch (err) {
    return toActionError(err);
  }
}

export async function updateBatchStatusAction(
  payload: unknown,
): Promise<ActionResult> {
  try {
    const admin = await requireAdmin();
    await updateInventoryBatchStatus(admin, payload);
    revalidateAllDashboardRoutes();
    return { ok: true };
  } catch (err) {
    return toActionError(err);
  }
}

export async function deleteInventoryBatchAction(
  batchId: string,
): Promise<ActionResult> {
  try {
    const admin = await requireAdmin();
    await deleteInventoryBatch(admin, batchId);
    revalidateAllDashboardRoutes();
    return { ok: true };
  } catch (err) {
    return toActionError(err);
  }
}
