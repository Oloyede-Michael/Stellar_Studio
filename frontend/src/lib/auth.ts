import { betterAuth } from "better-auth";
import { anonymous, jwt } from "better-auth/plugins";
import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import { Pool } from "pg";

function createAuth(secret: string, baseURL: string, connectionString?: string) {
  const baseDir = process.cwd().endsWith("frontend")
    ? process.cwd()
    : path.join(process.cwd(), "frontend");
  const database = connectionString
    ? new Pool({ connectionString })
    : new DatabaseSync(path.join(baseDir, "auth.db"));

  return betterAuth({
    database,
    secret,
    baseURL,
    emailAndPassword: { enabled: true },
    socialProviders: {
      ...(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET
        ? {
            github: {
              clientId: process.env.GITHUB_CLIENT_ID,
              clientSecret: process.env.GITHUB_CLIENT_SECRET,
            },
          }
        : {}),
    },
    plugins: [anonymous(), jwt()],
  });
}

let auth: ReturnType<typeof createAuth> | undefined;

export function getAuth() {
  if (auth) return auth;

  const secret = process.env.BETTER_AUTH_SECRET?.trim();
  const baseURL = process.env.BETTER_AUTH_URL?.trim();
  const connectionString = process.env.BETTER_AUTH_DATABASE_URL?.trim();
  if (!secret || (process.env.VERCEL && (!baseURL || !connectionString))) {
    return null;
  }

  auth = createAuth(secret, baseURL || "http://localhost:3000", connectionString);
  return auth;
}
