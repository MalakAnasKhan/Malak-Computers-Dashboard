import { NextResponse } from "next/server";
import { requireAdmin, requireApiUser } from "@/lib/rbac";
import { getIndirectExpensesData } from "@/lib/queries";
import { createIndirectExpense } from "@/lib/mutations";
import { handleApiError } from "@/lib/api-utils";

export async function GET() {
  try {
    const user = await requireApiUser();
    const data = await getIndirectExpensesData(user);
    return NextResponse.json(data);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const admin = await requireAdmin();
    const body = await req.json();
    const expense = await createIndirectExpense(admin, body);
    return NextResponse.json({ expense }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
