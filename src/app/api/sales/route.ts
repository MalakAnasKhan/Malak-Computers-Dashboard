import { NextResponse } from "next/server";
import { requireAdmin, requireApiUser } from "@/lib/rbac";
import { getSalesData } from "@/lib/queries";
import { createSale } from "@/lib/mutations";
import { handleApiError } from "@/lib/api-utils";

export async function GET() {
  try {
    const user = await requireApiUser();
    const data = await getSalesData(user);
    return NextResponse.json(data);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const admin = await requireAdmin();
    const body = await req.json();
    const sale = await createSale(admin, body);
    return NextResponse.json({ sale }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
