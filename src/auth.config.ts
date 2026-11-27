import type { NextAuthConfig } from "next-auth";
import type { UserRole } from "@prisma/client";

const DEV_AUTH_SECRET = "savora-dev-auth-secret-replace-in-production";

export const authSecret =
  process.env.AUTH_SECRET ??
  process.env.NEXTAUTH_SECRET ??
  (process.env.NODE_ENV !== "production" ? DEV_AUTH_SECRET : undefined);

export const authConfig: NextAuthConfig = {
  secret: authSecret,
  pages: {
    signIn: "/login",
  },
  session: {
    strategy: "jwt",
    maxAge: 60 * 60 * 12, // 12 hours
  },
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.sub = user.id;
        token.role = user.role;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.sub ?? "";
        session.user.role = (token.role as UserRole | undefined) ?? "STAFF";
      }
      return session;
    },
    authorized({ auth, request }) {
      const pathname = request.nextUrl.pathname;
      const role = auth?.user?.role;

      if (pathname.startsWith("/admin")) {
        return role === "ADMIN";
      }

      if (pathname.startsWith("/kitchen")) {
        return role === "ADMIN" || role === "KITCHEN" || role === "STAFF";
      }

      return true;
    },
  },
  providers: [],
};
