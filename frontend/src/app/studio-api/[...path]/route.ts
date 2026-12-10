import type { NextRequest } from "next/server";
import { getAuth } from "@/lib/auth";

const MAX_BODY_BYTES = 2_000_000;
const WORKSPACE_PATH = /^(?:health|projects(?:\/[0-9a-f]{32}(?:\/(?:build|wasm|artifact))?)?)$/;
const WORKSPACE_COOKIE = "stella_workspace";

function apiError(error: string, status: number) {
  return Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
}

async function proxy(request: NextRequest, context: RouteContext<"/studio-api/[...path]">) {
  const path = (await context.params).path.join("/");
  if (!WORKSPACE_PATH.test(path)) return apiError("Workspace route not found.", 404);

  const headers = new Headers();
  const session = request.cookies.get(WORKSPACE_COOKIE)?.value;
  if (session && /^[A-Za-z0-9_-]{43}$/.test(session)) headers.set("Cookie", `${WORKSPACE_COOKIE}=${session}`);

  if (path !== "health") {
    try {
      const auth = getAuth();
      const authSession = await auth?.api.getSession({ headers: request.headers });
      if (authSession?.user?.id) {
        headers.set("X-Studio-User", authSession.user.id);
      }
    } catch {
      // Session read error should not fail the proxy request.
    }
  }

  let body: ArrayBuffer | undefined;
  if (request.method !== "GET") {
    if (request.headers.get("X-Stella-Request") !== "1") return apiError("Workspace request required.", 403);
    if (Number(request.headers.get("Content-Length")) > MAX_BODY_BYTES) return apiError("Workspace request is too large.", 413);
    headers.set("X-Stella-Request", "1");
    headers.set("Content-Type", request.headers.get("Content-Type") || "");
    body = await request.arrayBuffer();
    if (body.byteLength > MAX_BODY_BYTES) return apiError("Workspace request is too large.", 413);
  }

  try {
    const origin = new URL(process.env.CHAINWORK_WORKSPACE_API?.trim() || process.env.STELLA_WORKSPACE_API?.trim() || "http://127.0.0.1:8090");
    const local = ["127.0.0.1", "localhost", "[::1]"].includes(origin.hostname);
    if ((origin.protocol !== "https:" && !(local && origin.protocol === "http:"))
        || origin.username || origin.password || origin.pathname !== "/" || origin.search || origin.hash) {
      return apiError("Set CHAINWORK_WORKSPACE_API to the workspace API origin.", 503);
    }
    if (!local) {
      const token = process.env.CHAINWORK_WORKSPACE_API_TOKEN?.trim() || process.env.STELLA_WORKSPACE_API_TOKEN?.trim();
      if (token) headers.set("Authorization", `Bearer ${token}`);
    }
    const upstream = await fetch(new URL(path, origin), {
      method: request.method,
      headers,
      body,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(60_000),
    });
    if (upstream.status === 401) return apiError("Check the workspace API proxy token.", 502);
    const responseHeaders = new Headers({ "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
    const contentType = upstream.headers.get("Content-Type");
    if (contentType) responseHeaders.set("Content-Type", contentType);
    const cookie = upstream.headers.get("Set-Cookie");
    if (cookie?.startsWith(`${WORKSPACE_COOKIE}=`)) {
      responseHeaders.set("Set-Cookie", request.nextUrl.protocol === "https:" ? `${cookie}; Secure` : cookie);
    }
    return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
  } catch {
    return apiError("The workspace API is unavailable. Check CHAINWORK_WORKSPACE_API and try again.", 502);
  }
}

export { proxy as GET, proxy as POST, proxy as PUT };
