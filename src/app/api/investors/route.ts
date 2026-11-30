import { NextResponse } from "next/server";
import { requireAdmin, requireApiUser } from "@/lib/rbac";
import { getShareholdersPortalData } from "@/lib/queries";
import { createCapitalTransaction } from "@/lib/mutations";
import { handleApiError } from "@/lib/api-utils";

export async function GET() {
  try {
    const user = await requireApiUser();
    const data = await getShareholdersPortalData(user);
    return NextResponse.json(data);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const admin = await requireAdmin();
    const body = await req.json();
    const transaction = await createCapitalTransaction(admin, body);
    return NextResponse.json({ transaction }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
