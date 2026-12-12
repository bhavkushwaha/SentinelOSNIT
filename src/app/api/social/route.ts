import { NextResponse } from "next/server";

import { getSocial } from "@/lib/server/social";

export const dynamic = "force-dynamic";

export async function GET() {
  const feed = await getSocial();
  return NextResponse.json(feed, { headers: { "Cache-Control": "no-store" } });
}
