import type { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";
import { auth } from "@/auth";

export async function requireStaffApiSession(allowedRoles: UserRole[]) {
  const session = await auth();
  if (!session?.user) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { ok: false, error: "Authentication required." },
        { status: 401 }
      ),
    };
  }

  if (!allowedRoles.includes(session.user.role)) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { ok: false, error: "Insufficient permissions for this action." },
        { status: 403 }
      ),
    };
  }

  return { ok: true as const, session };
}
