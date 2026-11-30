import { betterAuth } from "better-auth";
import { anonymous, jwt } from "better-auth/plugins";
import { DatabaseSync } from "node:sqlite";
import path from "node:path";

const baseDir = process.cwd().endsWith("frontend")
  ? process.cwd()
  : path.join(process.cwd(), "frontend");
const dbPath = path.join(baseDir, "auth.db");
const db = new DatabaseSync(dbPath);
const secret = process.env.BETTER_AUTH_SECRET;

if (!secret) {
  throw new Error("BETTER_AUTH_SECRET must be set to start authentication.");
}

export const auth = betterAuth({
  database: db,
  secret,
  baseURL: process.env.BETTER_AUTH_URL || "http://localhost:3000",
  emailAndPassword: {
    enabled: true,
  },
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
  plugins: [
    anonymous(),
    jwt(),
  ],
});

export type Session = typeof auth.$Infer.Session;
