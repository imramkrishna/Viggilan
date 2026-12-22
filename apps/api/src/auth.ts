import crypto from "node:crypto";
import {
  clearUserOrgsGitHubError,
  db,
  members,
  orgs,
  schema,
  withOrgContext,
  withUserContext,
} from "@viggilan/core";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { eq } from "drizzle-orm";
import { sendVerificationEmail } from "./email";

export const webOrigins = (process.env.WEB_URL ?? "http://localhost:3000")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const authSecret =
  process.env.BETTER_AUTH_SECRET ??
  (process.env.NODE_ENV === "production"
    ? undefined
    : "viggilan-dev-secret-change-in-production-32-chars");

if (!authSecret) {
  throw new Error("BETTER_AUTH_SECRET must be set in production.");
}

const cookieDomain = process.env.AUTH_COOKIE_DOMAIN?.trim();

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL ?? "http://localhost:4000",
  secret: authSecret,
  trustedOrigins: webOrigins,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema,
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    requireEmailVerification: true,
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      await sendVerificationEmail({
        to: user.email,
        name: user.name,
        url,
      });
    },
  },
  account: {
    accountLinking: {
      enabled: true,
      trustedProviders: ["github"],
      requireLocalEmailVerified: true,
    },
  },
  socialProviders: {
    github: {
      clientId: process.env.GITHUB_CLIENT_ID ?? "",
      clientSecret: process.env.GITHUB_CLIENT_SECRET ?? "",
      scope: ["repo", "read:user", "user:email"],
    },
  },
  advanced: {
    database: {
      generateId: () => crypto.randomUUID(),
    },
    ...(cookieDomain
      ? {
          crossSubDomainCookies: {
            enabled: true,
            domain: cookieDomain,
          },
        }
      : {}),
  },
  databaseHooks: {
    user: {
      create: {
        after: async (createdUser) => {
          // Check under user RLS context whether this user already belongs to an org
          const existing = await withUserContext(createdUser.id, (tx) =>
            tx
              .select()
              .from(members)
              .where(eq(members.userId, createdUser.id))
              .limit(1)
          );

          if (existing.length > 0) return;

          const workspaceName = `${createdUser.name || "Team"}'s Workspace`;
          console.log(`Provisioning default workspace "${workspaceName}" for new user ${createdUser.id}`);
          const [org] = await db
            .insert(orgs)
            .values({ name: workspaceName })
            .returning();

          if (!org) {
            console.error(`Failed to create default workspace for user ${createdUser.id}`);
            return;
          }

          // Provision membership inside the new org's RLS context
          await withOrgContext(org.id, async (tx) => {
            await tx.insert(members).values({
              orgId: org.id,
              userId: createdUser.id,
              role: "admin",
            });
          });
          console.log(`Created workspace ${org.id} and admin membership for user ${createdUser.id}`);
        },
      },
    },
    account: {
      create: {
        after: async (createdAccount) => {
          if (createdAccount.providerId === "github") {
            await clearUserOrgsGitHubError(createdAccount.userId);
          }
        },
      },
      update: {
        after: async (updatedAccount) => {
          if (updatedAccount.providerId === "github") {
            await clearUserOrgsGitHubError(updatedAccount.userId);
          }
        },
      },
    },
  },
});

export type Auth = typeof auth;
