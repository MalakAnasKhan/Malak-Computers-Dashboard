"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/rbac";
import { toActionError, type ActionResult } from "@/lib/action-result";
import {
  createSale,
  createSplitComboSale,
  deleteSale,
  updateSalePayment,
} from "@/lib/mutations";

function revalidateAllDashboardRoutes() {
  revalidatePath("/");
  revalidatePath("/inventory");
  revalidatePath("/sales");
  revalidatePath("/analytics");
  revalidatePath("/investors");
}

export async function createSaleAction(
  payload: unknown,
): Promise<ActionResult<{ id: string }>> {
  try {
    const admin = await requireAdmin();
    const sale = await createSale(admin, payload);
    revalidateAllDashboardRoutes();
    return { ok: true, data: { id: sale.id } };
  } catch (err) {
    return toActionError(err);
  }
}

export async function createSplitComboSaleAction(
  payload: unknown,
): Promise<ActionResult<{ count: number }>> {
  try {
    const admin = await requireAdmin();
    const sales = await createSplitComboSale(admin, payload);
    revalidateAllDashboardRoutes();
    return { ok: true, data: { count: sales.length } };
  } catch (err) {
    return toActionError(err);
  }
}

export async function updateSalePaymentAction(
  payload: unknown,
): Promise<ActionResult> {
  try {
    const admin = await requireAdmin();
    await updateSalePayment(admin, payload);
    revalidateAllDashboardRoutes();
    return { ok: true };
  } catch (err) {
    return toActionError(err);
  }
}

export async function deleteSaleAction(saleId: string): Promise<ActionResult> {
  try {
    const admin = await requireAdmin();
    await deleteSale(admin, saleId);
    revalidateAllDashboardRoutes();
    return { ok: true };
  } catch (err) {
    return toActionError(err);
  }
}
