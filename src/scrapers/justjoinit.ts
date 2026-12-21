import * as cheerio from "cheerio";
import type { JobPosting } from "../types.js";
import { cleanText, fetchJson, fetchText, type JobScraper } from "./base.js";

interface JustJoinOffer {
  slug?: string;
  id?: string;
  title?: string;
  companyName?: string;
  company_name?: string;
  city?: string;
  countryCode?: string;
  workplaceType?: string;
  remote?: boolean;
  requiredSkills?: string[];
  employmentTypes?: Array<{
    from?: number | null;
    to?: number | null;
    currency?: string;
    type?: string;
  }>;
  publishedAt?: string;
}

/**
 * JustJoin.it — Poland's largest IT & GameDev job board.
 * Checks public GameDev & Unity listings (tries JSON API first, falls back to Next.js HTML payload).
 */
export class JustJoinItScraper implements JobScraper {
  readonly name = "justjoinit";

  async fetchJobs(): Promise<JobPosting[]> {
    const nowIso = new Date().toISOString();
    const urls = [
      "https://justjoin.it/job-offers/all-locations/game",
      "https://justjoin.it/job-offers/all-locations?keyword=slot",
      "https://justjoin.it/job-offers/all-locations?keyword=unity",
    ];

    const results: JobPosting[] = [];
    const seen = new Set<string>();

    // Attempt public JSON API first if available
    try {
      const apiData = await fetchJson<{ data?: JustJoinOffer[] } | JustJoinOffer[]>(
        "https://api.justjoin.it/v2/user-panel/offers?categories[]=game&page=1&perPage=50",
        { headers: { Version: "2" } }
      );
      const list = Array.isArray(apiData) ? apiData : apiData.data ?? [];
      for (const offer of list) {
        const slug = offer.slug ?? offer.id;
        if (!slug || seen.has(slug)) continue;
        seen.add(slug);

        const salaryParts: string[] = [];
        for (const emp of offer.employmentTypes ?? []) {
          if (emp.from || emp.to) {
            salaryParts.push(`${emp.from ?? ""}-${emp.to ?? ""} ${(emp.currency ?? "PLN").toUpperCase()}`);
          }
        }

        const isRemote =
          Boolean(offer.remote) ||
          (offer.workplaceType ?? "").toLowerCase().includes("remote");

        results.push({
          source: this.name,
          externalId: slug,
          title: offer.title ?? "Game Developer",
          company: offer.companyName ?? offer.company_name ?? "Unknown",
          url: `https://justjoin.it/job-offer/${slug}`,
          location: [offer.city, offer.countryCode ?? "Poland"].filter(Boolean).join(", "),
          description: (offer.requiredSkills ?? []).join(", "),
          salaryRaw: salaryParts[0] ?? "",
          isRemote,
          hasRelocation: false,
          tags: offer.requiredSkills ?? ["gamedev", "poland"],
          publishedAt: offer.publishedAt,
          scrapedAt: nowIso,
        });
      }
      if (results.length > 0) return results;
    } catch {
      // Fallback to HTML parsing below
    }

    for (const pageUrl of urls) {
      try {
        const html = await fetchText(pageUrl);
        const $ = cheerio.load(html);

        $("a[href*='/job-offer/']").each((_, el) => {
          const a = $(el);
          const href = a.attr("href") ?? "";
          const slug = href.split("/job-offer/")[1]?.split(/[?#]/)[0];
          if (!slug || seen.has(slug)) return;
          seen.add(slug);

          const text = cleanText(a.text());
          const title = cleanText(a.find("h2, h3").first().text()) || text.slice(0, 80);
          if (!title) return;

          results.push({
            source: this.name,
            externalId: slug,
            title,
            company: "JustJoin.it Employer",
            url: `https://justjoin.it/job-offer/${slug}`,
            location: text.toLowerCase().includes("remote") ? "Remote, Poland" : "Poland",
            description: text,
            salaryRaw: text.match(/\d[\d\s]*\s*-\s*\d[\d\s]*\s*(?:PLN|EUR|USD)/i)?.[0] ?? "",
            isRemote: text.toLowerCase().includes("remote"),
            hasRelocation: false,
            tags: ["poland", "justjoinit"],
            scrapedAt: nowIso,
          });
        });
      } catch (err) {
        console.warn(`[justjoinit] Failed ${pageUrl}:`, (err as Error).message);
      }
    }

    return results;
  }
}
