import { getAuth } from "@/lib/auth";

function handleAuth(request: Request) {
  const pathname = new URL(request.url).pathname;
  const auth = getAuth();
  if (auth) return auth.handler(request);

  const headers = { "Cache-Control": "no-store" };
  if (request.method === "GET" && pathname === "/api/auth/get-session") {
    return Response.json(null, { headers });
  }
  return Response.json(
    { message: "Sign-in is unavailable. You can still use a guest workspace." },
    { status: 503, headers },
  );
}

export { handleAuth as GET, handleAuth as POST };
