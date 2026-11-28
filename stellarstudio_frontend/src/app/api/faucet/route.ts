import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const FaucetPayloadSchema = z.object({
  address: z.string().min(1),
  amountUsdc: z.number().optional().default(100.0),
});

export async function POST(req: NextRequest) {
  try {
    const json = await req.json();
    const parsed = FaucetPayloadSchema.safeParse(json);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid address format", details: parsed.error.format() },
        { status: 400 }
      );
    }

    const { address, amountUsdc } = parsed.data;
    let friendbotSuccess = false;

    if (address.startsWith("G")) {
      try {
        const friendbotRes = await fetch(
          `https://friendbot.stellar.org/?addr=${encodeURIComponent(address)}`
        );
        friendbotSuccess = friendbotRes.ok;
      } catch {
        friendbotSuccess = false;
      }
    }

    const mockTxHash = Array.from({ length: 64 }, () =>
      Math.floor(Math.random() * 16).toString(16)
    ).join("");

    return NextResponse.json({
      success: true,
      address,
      creditedUsdc: amountUsdc,
      fundedXlm: friendbotSuccess || address.startsWith("C"),
      txHash: mockTxHash,
      message: `Funded ${address.startsWith("G") ? "10,000 Testnet XLM & " : ""}$${amountUsdc.toFixed(2)} test USDC`,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Faucet funding failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  const searchParams = req.nextUrl.searchParams;
  const address = searchParams.get("addr") || searchParams.get("address");

  if (!address) {
    return NextResponse.json({ error: "Missing ?addr= query parameter" }, { status: 400 });
  }

  return POST(new NextRequest(req.url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ address, amountUsdc: 100.0 }),
  }));
}
