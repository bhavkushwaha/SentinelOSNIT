import { NextResponse } from "next/server";

import { fetchLiveNews } from "@/lib/live-data";
import { type Scope } from "@/lib/types";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const scope = (searchParams.get("scope") || "world") as Scope;

  try {
    const news = await fetchLiveNews(scope);
    return NextResponse.json({ news });
  } catch {
    return NextResponse.json({ news: [] }, { status: 200 });
  }
}
