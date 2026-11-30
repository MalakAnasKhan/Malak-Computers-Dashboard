"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/rbac";
import { toActionError, type ActionResult } from "@/lib/action-result";
import {
  createGeneralExpense,
  deleteGeneralExpense,
  toggleGeneralExpenseDeductible,
} from "@/lib/mutations";

function revalidateExpenseRoutes() {
  revalidatePath("/");
  revalidatePath("/expenses");
}

export async function createGeneralExpenseAction(
  payload: unknown,
): Promise<ActionResult<{ id: string }>> {
  try {
    const admin = await requireAdmin();
    const expense = await createGeneralExpense(admin, payload);
    revalidateExpenseRoutes();
    return { ok: true, data: { id: expense.id } };
  } catch (err) {
    return toActionError(err);
  }
}

export async function toggleGeneralExpenseDeductibleAction(
  expenseId: string,
): Promise<ActionResult> {
  try {
    const admin = await requireAdmin();
    await toggleGeneralExpenseDeductible(admin, expenseId);
    revalidateExpenseRoutes();
    return { ok: true };
  } catch (err) {
    return toActionError(err);
  }
}

export async function deleteGeneralExpenseAction(
  expenseId: string,
): Promise<ActionResult> {
  try {
    const admin = await requireAdmin();
    await deleteGeneralExpense(admin, expenseId);
    revalidateExpenseRoutes();
    return { ok: true };
  } catch (err) {
    return toActionError(err);
  }
}
