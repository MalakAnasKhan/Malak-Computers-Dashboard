"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/rbac";
import { toActionError, type ActionResult } from "@/lib/action-result";
import {
  createIndirectExpense,
  deleteIndirectExpense,
  toggleIndirectExpenseDeductible,
  updateIndirectExpense,
} from "@/lib/mutations";

function revalidateExpenseRoutes() {
  revalidatePath("/");
  revalidatePath("/analytics");
  revalidatePath("/investors");
  revalidatePath("/indirect-expenses");
  revalidatePath("/expenses");
}

export async function createIndirectExpenseAction(
  payload: unknown,
): Promise<ActionResult<{ id: string; expenseCode: string }>> {
  try {
    const admin = await requireAdmin();
    const expense = await createIndirectExpense(admin, payload);
    revalidateExpenseRoutes();
    return {
      ok: true,
      data: { id: expense.id, expenseCode: expense.expenseCode },
    };
  } catch (err) {
    return toActionError(err);
  }
}

export async function updateIndirectExpenseAction(
  payload: unknown,
): Promise<ActionResult<{ id: string }>> {
  try {
    const admin = await requireAdmin();
    const expense = await updateIndirectExpense(admin, payload);
    revalidateExpenseRoutes();
    return { ok: true, data: { id: expense.id } };
  } catch (err) {
    return toActionError(err);
  }
}

export async function toggleIndirectExpenseDeductibleAction(
  expenseId: string,
): Promise<ActionResult> {
  try {
    const admin = await requireAdmin();
    await toggleIndirectExpenseDeductible(admin, expenseId);
    revalidateExpenseRoutes();
    return { ok: true };
  } catch (err) {
    return toActionError(err);
  }
}

export async function deleteIndirectExpenseAction(
  expenseId: string,
): Promise<ActionResult> {
  try {
    const admin = await requireAdmin();
    await deleteIndirectExpense(admin, expenseId);
    revalidateExpenseRoutes();
    return { ok: true };
  } catch (err) {
    return toActionError(err);
  }
}
