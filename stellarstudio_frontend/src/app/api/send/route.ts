import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const SendPayloadSchema = z.union([
  z.object({
    func: z.string(),
    auth: z.any(),
  }),
  z.object({
    xdr: z.string().min(1),
  }),
]);

export async function POST(req: NextRequest) {
  try {
    const json = await req.json();
    const parsed = SendPayloadSchema.safeParse(json);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid payload format", details: parsed.error.format() },
        { status: 400 }
      );
    }

    const relayerUrl = process.env.RELAYER_URL;
    const relayerApiKey = process.env.RELAYER_API_KEY;

    if (!relayerUrl) {
      const mockTxHash = Array.from({ length: 64 }, () =>
        Math.floor(Math.random() * 16).toString(16)
      ).join("");
      return NextResponse.json({
        success: true,
        txHash: mockTxHash,
        status: "SUCCESS",
        mode: "simulated_relayer",
      });
    }

    const res = await fetch(relayerUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(relayerApiKey ? { Authorization: `Bearer ${relayerApiKey}` } : {}),
      },
      body: JSON.stringify(parsed.data),
    });

    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
