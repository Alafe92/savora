import crypto from "node:crypto";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { UserRole } from "@prisma/client";
import { z } from "zod";
import { authConfig } from "@/auth.config";
import { prisma } from "@/lib/prisma";
import { checkDistributedRateLimit } from "@/lib/rate-limit";

const CredentialsSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(6),
});

function verifyScryptPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  const derived = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, "hex");
  if (derived.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derived, expectedBuf);
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      name: "Savora Staff Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(rawCredentials) {
        const parsed = CredentialsSchema.safeParse(rawCredentials);
        if (!parsed.success) return null;

        const email = parsed.data.email.toLowerCase();
        const password = parsed.data.password;

        const rate = await checkDistributedRateLimit(
          `auth-email:${email}`,
          5,
          5 * 60_000
        );
        if (!rate.allowed) {
          return null;
        }

        try {
          const user = await prisma.user.findUnique({
            where: { email },
          });

          if (user && user.isActive && verifyScryptPassword(password, user.passwordHash)) {
            return {
              id: user.id,
              email: user.email,
              name: user.name,
              role: user.role,
            };
          }
        } catch {
          // Allow development login fallback if local Postgres is not yet provisioned
          if (process.env.NODE_ENV !== "production") {
            const adminEmail = (
              process.env.ADMIN_SEED_EMAIL ?? "admin@savora.ng"
            ).toLowerCase();
            const adminPass =
              process.env.ADMIN_SEED_PASSWORD ?? "ChangeMeAdmin123!";
            const kitchenEmail = (
              process.env.KITCHEN_SEED_EMAIL ?? "kitchen@savora.ng"
            ).toLowerCase();
            const kitchenPass =
              process.env.KITCHEN_SEED_PASSWORD ?? "ChangeMeKitchen123!";

            if (email === adminEmail && password === adminPass) {
              return {
                id: "dev-admin",
                email: adminEmail,
                name: "Savora Admin (Dev)",
                role: UserRole.ADMIN,
              };
            }
            if (email === kitchenEmail && password === kitchenPass) {
              return {
                id: "dev-kitchen",
                email: kitchenEmail,
                name: "Savora Kitchen (Dev)",
                role: UserRole.KITCHEN,
              };
            }
          }
        }

        return null;
      },
    }),
  ],
});
