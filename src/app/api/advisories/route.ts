import { NextResponse } from "next/server";

import { getAdvisories } from "@/lib/server/advisories";

export const dynamic = "force-dynamic";

export async function GET() {
  const feed = await getAdvisories();
  return NextResponse.json(feed, { headers: { "Cache-Control": "no-store" } });
}
