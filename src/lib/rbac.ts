import { redirect } from "next/navigation";
import type { UserRole } from "@prisma/client";
import { auth } from "./auth";

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  shareholderId: string | null;
}

export class AuthorizationError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 403) {
    super(message);
    this.name = "AuthorizationError";
    this.statusCode = statusCode;
  }
}

export async function getSessionUser(): Promise<AuthenticatedUser | null> {
  const session = await auth();
  if (!session?.user?.id) {
    return null;
  }
  return {
    id: session.user.id,
    name: session.user.name ?? "User",
    email: session.user.email ?? "",
    role: session.user.role,
    shareholderId: session.user.shareholderId ?? null,
  };
}

export async function requireUser(): Promise<AuthenticatedUser> {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }
  return user;
}

export async function requireApiUser(): Promise<AuthenticatedUser> {
  const user = await getSessionUser();
  if (!user) {
    throw new AuthorizationError("Authentication required", 401);
  }
  return user;
}

export async function requireAdmin(): Promise<AuthenticatedUser> {
  const user = await getSessionUser();
  if (!user) {
    throw new AuthorizationError("Authentication required", 401);
  }
  if (user.role !== "ADMIN") {
    throw new AuthorizationError(
      "Forbidden: Admin privileges required for this action",
      403,
    );
  }
  return user;
}

export function assertCanReadShareholderLedger(
  user: AuthenticatedUser,
  targetShareholderId: string,
): void {
  if (user.role === "ADMIN") return;
  if (user.shareholderId !== targetShareholderId) {
    throw new AuthorizationError(
      "Forbidden: Investors can only access their own shareholder ledger",
      403,
    );
  }
}
