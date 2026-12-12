import { NextResponse } from "next/server";

import { BriefUnavailable, getBrief } from "@/lib/server/brief";
import { THEATER_BY_ID } from "@/lib/theaters";
import type { TheaterId } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("theater") ?? "global";
  const theater = (id in THEATER_BY_ID ? id : "global") as TheaterId;
  try {
    return NextResponse.json(await getBrief(theater));
  } catch (err) {
    const message =
      err instanceof BriefUnavailable ? err.message : "The brief could not be generated. Check the server log.";
    if (!(err instanceof BriefUnavailable)) console.error("[brief]", err);
    return NextResponse.json({ error: message }, { status: 503 });
  }
}
