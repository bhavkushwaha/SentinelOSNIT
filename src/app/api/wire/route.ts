import { NextResponse } from "next/server";

import { getWire } from "@/lib/server/wire";

export const dynamic = "force-dynamic";

export async function GET() {
  const feed = await getWire();
  return NextResponse.json(feed, { headers: { "Cache-Control": "no-store" } });
}
