import { NextResponse } from "next/server";

import { getHazards } from "@/lib/server/hazards";

export const dynamic = "force-dynamic";

export async function GET() {
  const feed = await getHazards();
  return NextResponse.json(feed, { headers: { "Cache-Control": "no-store" } });
}
