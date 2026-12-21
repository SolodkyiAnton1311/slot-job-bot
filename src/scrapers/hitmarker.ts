import * as cheerio from "cheerio";
import type { JobPosting } from "../types.js";
import { cleanText, fetchText, sleep, type JobScraper } from "./base.js";

/**
 * Hitmarker.net — one of the largest global Gaming & iGaming job boards.
 */
export class HitmarkerScraper implements JobScraper {
  readonly name = "hitmarker";

  private readonly urls = [
    "https://hitmarker.net/jobs?keyword=slot",
    "https://hitmarker.net/jobs?keyword=igaming",
    "https://hitmarker.net/jobs?keyword=casino+developer",
    "https://hitmarker.net/jobs?keyword=unity",
  ];

  async fetchJobs(): Promise<JobPosting[]> {
    const results: JobPosting[] = [];
    const seenUrls = new Set<string>();
    const nowIso = new Date().toISOString();

    for (const pageUrl of this.urls) {
      try {
        const html = await fetchText(pageUrl);
        const $ = cheerio.load(html);

        $("a[href*='/jobs/']").each((_, el) => {
          const a = $(el);
          const href = a.attr("href") ?? "";
          if (!/\/jobs\/[^/?#]+-\d+/.test(href) && !/\/jobs\/[a-z0-9-]+$/i.test(href)) return;

          const fullUrl = href.startsWith("http") ? href : `https://hitmarker.net${href}`;
          if (seenUrls.has(fullUrl)) return;

          const card = a.closest("article, li, div");
          const title = cleanText(a.find("h2, h3, p").first().text() || a.text());
          if (!title || title.length < 4) return;

          seenUrls.add(fullUrl);
          const cardText = cleanText(card.text());
          const lower = cardText.toLowerCase();

          // Try to separate company and location heuristically
          const company = cleanText(card.find("[class*='company'], span").first().text());
          const slug = fullUrl.split("/jobs/")[1]?.split(/[?#]/)[0] ?? fullUrl;

          results.push({
            source: this.name,
            externalId: slug,
            title,
            company: company && company !== title ? company : "Hitmarker Studio",
            url: fullUrl,
            location: lower.includes("remote") ? "Remote" : "",
            description: cardText,
            salaryRaw:
              cardText.match(/([$€£]\s?\d[\d,kK]*(?:\s*-\s*[$€£]?\s?\d[\d,kK]*)?)/)?.[1] ?? "",
            isRemote: lower.includes("remote"),
            hasRelocation: lower.includes("relocation"),
            tags: ["gaming", "hitmarker"],
            scrapedAt: nowIso,
          });
        });

        await sleep(500);
      } catch (err) {
        console.warn(`[hitmarker] Failed ${pageUrl}:`, (err as Error).message);
      }
    }

    return results;
  }
}
