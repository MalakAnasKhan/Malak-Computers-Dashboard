import { NextResponse } from "next/server";
import { requireAdmin, requireApiUser } from "@/lib/rbac";
import { getInventoryBatches } from "@/lib/queries";
import { createInventoryBatch } from "@/lib/mutations";
import { handleApiError } from "@/lib/api-utils";

export async function GET() {
  try {
    await requireApiUser();
    const batches = await getInventoryBatches();
    return NextResponse.json({ batches });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const admin = await requireAdmin();
    const body = await req.json();
    const batch = await createInventoryBatch(admin, body);
    return NextResponse.json({ batch }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
