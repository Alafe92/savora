import { NextResponse } from "next/server";
import type { NextAuthConfig } from "next-auth";
import type { UserRole } from "@prisma/client";

const DEV_AUTH_SECRET = "savora-dev-auth-secret-replace-in-production";

export const authSecret =
  process.env.AUTH_SECRET ??
  process.env.NEXTAUTH_SECRET ??
  (process.env.NODE_ENV !== "production" ? DEV_AUTH_SECRET : undefined);

export const authConfig: NextAuthConfig = {
  secret: authSecret,
  trustHost: true,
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

      const buildSameOriginRedirect = (targetPath: string, callbackPath?: string) => {
        const url = request.nextUrl.clone();
        url.pathname = targetPath;
        url.search = callbackPath
          ? `?callbackUrl=${encodeURIComponent(callbackPath)}`
          : "";
        return NextResponse.redirect(url);
      };

      if (pathname.startsWith("/admin")) {
        if (role === "ADMIN") return true;
        if (role === "KITCHEN" || role === "STAFF") {
          return buildSameOriginRedirect("/kitchen");
        }
        return buildSameOriginRedirect("/login", pathname);
      }

      if (pathname.startsWith("/kitchen")) {
        if (role === "ADMIN" || role === "KITCHEN" || role === "STAFF") {
          return true;
        }
        return buildSameOriginRedirect("/login", pathname);
      }

      return true;
    },
  },
  providers: [],
};
