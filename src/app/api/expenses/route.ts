import { NextResponse } from "next/server";
import { requireAdmin, requireApiUser } from "@/lib/rbac";
import { getGeneralExpensesData } from "@/lib/queries";
import { createGeneralExpense } from "@/lib/mutations";
import { handleApiError } from "@/lib/api-utils";

export async function GET() {
  try {
    await requireApiUser();
    const data = await getGeneralExpensesData();
    return NextResponse.json(data);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const admin = await requireAdmin();
    const body = await req.json();
    const expense = await createGeneralExpense(admin, body);
    return NextResponse.json({ expense }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
