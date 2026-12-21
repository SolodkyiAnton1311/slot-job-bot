import type { JobPosting } from "../types.js";
import { fetchJson, type JobScraper } from "./base.js";

interface NfjPosting {
  id?: string;
  url?: string;
  title?: string;
  name?: string;
  category?: string;
  technology?: string;
  fullyRemote?: boolean;
  salary?: {
    from?: number;
    to?: number;
    currency?: string;
    type?: string;
  };
  places?: Array<{ city?: string; country?: { name?: string } }>;
  tiles?: { values?: Array<{ value?: string }> };
  posted?: number;
}

interface NfjResponse {
  postings?: NfjPosting[];
}

/**
 * NoFluffJobs — Poland & EU job board where EVERY job has a mandatory salary range!
 * Uses their public search API endpoint.
 */
export class NoFluffJobsScraper implements JobScraper {
  readonly name = "nofluffjobs";

  async fetchJobs(): Promise<JobPosting[]> {
    const nowIso = new Date().toISOString();
    const results: JobPosting[] = [];
    const seen = new Set<string>();

    const queries = [
      { rawSearch: "category=gaming" },
      { rawSearch: "requirement=unity" },
      { rawSearch: "slot" },
      { rawSearch: "igaming" },
    ];

    for (const payload of queries) {
      try {
        const data = await fetchJson<NfjResponse>(
          "https://nofluffjobs.com/api/search/posting?salaryCurrency=USD&salaryPeriod=month&region=pl",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Origin: "https://nofluffjobs.com",
              Referer: "https://nofluffjobs.com/",
            },
            body: JSON.stringify({
              criteriaSearch: {},
              rawSearch: payload.rawSearch,
              page: 1,
            }),
          }
        );

        for (const p of data.postings ?? []) {
          const slug = p.url ?? p.id;
          if (!slug || seen.has(slug)) continue;
          seen.add(slug);

          const places = (p.places ?? [])
            .map((pl) => [pl.city, pl.country?.name].filter(Boolean).join(", "))
            .filter(Boolean);
          const location = p.fullyRemote
            ? places.length > 0
              ? `Remote (${places.slice(0, 2).join(" / ")})`
              : "Remote, Poland"
            : places.slice(0, 2).join(" / ") || "Poland";

          const sal = p.salary;
          const salaryRaw =
            sal && (sal.from || sal.to)
              ? `${sal.from ?? ""}-${sal.to ?? ""} ${sal.currency ?? "USD"} (${sal.type ?? "month"})`
              : "";

          const tags = [
            p.category,
            p.technology,
            ...(p.tiles?.values?.map((v) => v.value) ?? []),
          ].filter((v): v is string => Boolean(v));

          results.push({
            source: this.name,
            externalId: slug,
            title: p.title ?? "Developer",
            company: p.name ?? "Unknown",
            url: `https://nofluffjobs.com/job/${slug}`,
            location,
            description: tags.join(", "),
            salaryRaw,
            salaryMinUsd: sal?.currency?.toUpperCase() === "USD" ? sal.from : undefined,
            salaryMaxUsd: sal?.currency?.toUpperCase() === "USD" ? sal.to : undefined,
            isRemote: Boolean(p.fullyRemote),
            hasRelocation: false,
            tags,
            publishedAt: p.posted ? new Date(p.posted).toISOString() : undefined,
            scrapedAt: nowIso,
          });
        }
      } catch (err) {
        console.warn(`[nofluffjobs] Query "${payload.rawSearch}" failed:`, (err as Error).message);
      }
    }

    return results;
  }
}
