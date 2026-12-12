import "server-only";

import type { CyberItem, Feed } from "../types";
import { cached, fetchJson, track } from "./http";

type Kev = {
  vulnerabilities: {
    cveID: string;
    vendorProject: string;
    product: string;
    vulnerabilityName: string;
    dateAdded: string;
    shortDescription: string;
    dueDate?: string;
    knownRansomwareCampaignUse?: string;
  }[];
};

async function kev(): Promise<CyberItem[]> {
  return cached("kev", 30 * 60_000, async () => {
    const data = await fetchJson<Kev>(
      "https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json",
      { timeoutMs: 20_000 },
    );
    return data.vulnerabilities
      .sort((a, b) => b.dateAdded.localeCompare(a.dateAdded))
      .slice(0, 40)
      .map((v) => ({
        id: `kev-${v.cveID}`,
        kind: "cyber",
        cve: v.cveID,
        vendor: v.vendorProject,
        product: v.product,
        name: v.vulnerabilityName,
        description: v.shortDescription,
        addedAt: v.dateAdded,
        dueAt: v.dueDate,
        ransomware: v.knownRansomwareCampaignUse === "Known",
        url: `https://nvd.nist.gov/vuln/detail/${v.cveID}`,
      }));
  });
}

export async function getCyber(): Promise<Feed<CyberItem>> {
  const r = await track("cisa-kev", "CISA known exploited CVEs", kev);
  return { items: r.items, sources: [r.status], updatedAt: new Date().toISOString() };
}
