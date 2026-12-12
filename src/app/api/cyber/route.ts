import { NextResponse } from "next/server";

import { getCyber } from "@/lib/server/cyber";

export const dynamic = "force-dynamic";

export async function GET() {
  const feed = await getCyber();
  return NextResponse.json(feed, { headers: { "Cache-Control": "no-store" } });
}
