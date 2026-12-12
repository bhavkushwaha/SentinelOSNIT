import { NextResponse } from "next/server";

import { getAir } from "@/lib/server/air";

export const dynamic = "force-dynamic";

export async function GET() {
  const feed = await getAir();
  return NextResponse.json(feed, { headers: { "Cache-Control": "no-store" } });
}
