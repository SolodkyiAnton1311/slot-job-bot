import * as cheerio from "cheerio";
import type { JobPosting } from "../types.js";
import { cleanText, fetchText, type JobScraper } from "./base.js";

/**
 * SkillShot.pl — Poland's #1 game development job board.
 * Uses public HTML listing pages (programming / all recent jobs).
 */
export class SkillShotScraper implements JobScraper {
  readonly name = "skillshot";

  private readonly urls = [
    "https://www.skillshot.pl/jobs?category=programming",
    "https://www.skillshot.pl/jobs?q=slot",
    "https://www.skillshot.pl/jobs?q=unity",
  ];

  async fetchJobs(): Promise<JobPosting[]> {
    const results: JobPosting[] = [];
    const seenUrls = new Set<string>();
    const nowIso = new Date().toISOString();

    for (const pageUrl of this.urls) {
      try {
        const html = await fetchText(pageUrl);
        const $ = cheerio.load(html);

        // SkillShot renders job rows as table rows or cards containing links to /jobs/<id>
        $("a[href*='/jobs/']").each((_, el) => {
          const a = $(el);
          const href = a.attr("href") ?? "";
          if (!/\/jobs\/\d+/.test(href)) return;

          const fullUrl = href.startsWith("http") ? href : `https://www.skillshot.pl${href}`;
          if (seenUrls.has(fullUrl)) return;

          const row = a.closest("tr, article, .job-offer, .list-group-item, li, div.row");
          const title = cleanText(a.text());
          if (!title || title.length < 3) return;

          seenUrls.add(fullUrl);

          const rowText = cleanText(row.text());
          // Extract company & location heuristically from the row
          let company = "";
          const companyEl = row.find(".company, .studio, strong, td:nth-child(2)").first();
          if (companyEl.length) {
            const candidate = cleanText(companyEl.text());
            if (candidate && candidate !== title) company = candidate;
          }

          let location = "Poland";
          const locEl = row.find(".location, .city, td:nth-child(3)").first();
          if (locEl.length) {
            const candidate = cleanText(locEl.text());
            if (candidate && candidate !== title) location = candidate;
          }

          const salaryMatch = rowText.match(
            /(\d[\d\s,.]*\s*(?:-|–|to)\s*\d[\d\s,.]*\s*(?:PLN|zł|EUR|€|USD|\$)|\d[\d\s,.]*\s*(?:PLN|zł|EUR|€|USD|\$))/i
          );
          const salaryRaw = salaryMatch ? cleanText(salaryMatch[1]) : "";

          const idMatch = fullUrl.match(/\/jobs\/(\d+)/);
          const externalId = idMatch ? idMatch[1] : fullUrl;
          const lowerRow = rowText.toLowerCase();

          results.push({
            source: this.name,
            externalId,
            title,
            company: company || "SkillShot Studio",
            url: fullUrl,
            location,
            description: rowText,
            salaryRaw,
            isRemote: lowerRow.includes("remote") || lowerRow.includes("zdalnie"),
            hasRelocation: lowerRow.includes("relocation") || lowerRow.includes("relokac"),
            tags: ["gamedev", "poland"],
            scrapedAt: nowIso,
          });
        });
      } catch (err) {
        console.warn(`[skillshot] Failed ${pageUrl}:`, (err as Error).message);
      }
    }

    return results;
  }
}
