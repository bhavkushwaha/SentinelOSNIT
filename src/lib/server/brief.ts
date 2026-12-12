import "server-only";

import Anthropic from "@anthropic-ai/sdk";

import type { Brief, TheaterId, WireItem } from "../types";
import { THEATER_BY_ID } from "../theaters";
import { cached } from "./http";
import { getWire } from "./wire";

const MODEL = "claude-opus-5-5";

const SYSTEM = `You are a careful open-source intelligence analyst writing a situation report for a single reader who watches a live dashboard.
Work only from the headlines you are given. Do not add facts, numbers, or names that are not in them. When reports conflict or come from one source only, say so.
Write plain text in this shape:
BOTTOM LINE: two sentences on what matters most right now.
Then three to six short sections, each starting with a region name on its own line followed by two or three "- " bullet lines.
End with WATCH: two or three "- " bullet lines on what to look for next.
Keep the whole report under 320 words. No markdown headings, no bold.`;

export class BriefUnavailable extends Error {}

export async function getBrief(theater: TheaterId): Promise<Brief> {
  return cached(`brief:${theater}`, 10 * 60_000, async () => {
    const wire = await getWire();
    const cutoff = Date.now() - 18 * 3600_000;
    const pool = wire.items
      .filter((w) => w.theaters.includes(theater) && new Date(w.publishedAt).getTime() > cutoff)
      .sort((a, b) => b.score - a.score)
      .slice(0, 70);
    if (pool.length < 5) throw new BriefUnavailable("Not enough recent reporting to brief on yet.");

    const lines = pool.map(
      (w: WireItem) =>
        `[${w.publishedAt.slice(5, 16).replace("T", " ")}Z] (${w.source}${w.geo ? `, ${w.geo.place}` : ""}) ${w.title}`,
    );

    const client = new Anthropic();
    try {
      const response = await client.beta.messages.create({
        model: MODEL,
        max_tokens: 4000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        output_config: { effort: "low" },
        system: SYSTEM,
        messages: [
          {
            role: "user",
            content: `Theater: ${THEATER_BY_ID[theater].label}\nCurrent time: ${new Date().toISOString()}\n\nHeadlines, highest-priority first:\n${lines.join("\n")}`,
          },
        ],
      });
      if (response.stop_reason === "refusal") throw new BriefUnavailable("The model declined to brief on this set.");
      const text = response.content
        .flatMap((b) => (b.type === "text" ? [b.text] : []))
        .join("\n")
        .trim();
      return { text, generatedAt: new Date().toISOString(), model: response.model, basedOn: pool.length };
    } catch (err) {
      if (err instanceof Anthropic.AuthenticationError) {
        throw new BriefUnavailable("Add ANTHROPIC_API_KEY to .env.local (or run `ant auth login`) to enable AI briefs.");
      }
      if (err instanceof Anthropic.RateLimitError) throw new BriefUnavailable("Rate limited by the Claude API, try again shortly.");
      if (err instanceof Anthropic.APIError) throw new BriefUnavailable(`Claude API error ${err.status}.`);
      if (err instanceof Error && /credentials|apiKey|authToken/i.test(err.message)) {
        throw new BriefUnavailable("Add ANTHROPIC_API_KEY to .env.local (or run `ant auth login`) to enable AI briefs.");
      }
      throw err;
    }
  });
}
