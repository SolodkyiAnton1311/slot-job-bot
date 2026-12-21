import * as cheerio from "cheerio";
import type { JobPosting } from "../types.js";
import { cleanText, fetchText, sleep, type JobScraper } from "./base.js";

/**
 * InGameJob.com — major European / CIS / Cyprus / Malta / Poland gamedev & iGaming job board.
 */
export class InGameJobScraper implements JobScraper {
  readonly name = "ingamejob";

  private readonly urls = [
    "https://ingamejob.com/en/jobs/programming",
    "https://ingamejob.com/en/jobs?q=slot",
    "https://ingamejob.com/en/jobs?q=casino",
    "https://ingamejob.com/en/jobs?q=igaming",
    "https://ingamejob.com/en/jobs?q=unity",
    "https://ingamejob.com/en/jobs?q=pixi",
  ];

  async fetchJobs(): Promise<JobPosting[]> {
    const results: JobPosting[] = [];
    const seenUrls = new Set<string>();
    const nowIso = new Date().toISOString();

    for (const pageUrl of this.urls) {
      try {
        const html = await fetchText(pageUrl);
        const $ = cheerio.load(html);

        // InGameJob cards link to /en/job/<slug>
        $("a[href*='/job/']").each((_, el) => {
          const a = $(el);
          const href = a.attr("href") ?? "";
          if (!href.includes("/job/")) return;

          const fullUrl = href.startsWith("http") ? href : `https://ingamejob.com${href}`;
          if (seenUrls.has(fullUrl)) return;

          const card = a.closest("article, .job-card, .vacancy-card, .card, li, div");
          const title = cleanText(
            card.find("h2, h3, .job-title, .vacancy-title").first().text() || a.text()
          );
          if (!title || title.length < 3) return;

          seenUrls.add(fullUrl);

          const cardText = cleanText(card.text());
          const company = cleanText(
            card.find(".company, .company-name, [class*='company']").first().text()
          );
          const location = cleanText(
            card.find(".location, .city, [class*='location']").first().text()
          );
          const salaryRaw = cleanText(
            card.find(".salary, [class*='salary']").first().text()
          );

          const lower = cardText.toLowerCase();
          const slug = fullUrl.split("/job/")[1]?.split(/[?#]/)[0] ?? fullUrl;

          results.push({
            source: this.name,
            externalId: slug,
            title,
            company: company || "InGameJob Employer",
            url: fullUrl,
            location: location || (lower.includes("remote") ? "Remote" : ""),
            description: cardText,
            salaryRaw,
            isRemote: lower.includes("remote") || lower.includes("удален"),
            hasRelocation: lower.includes("relocation") || lower.includes("релокац"),
            tags: ["gamedev", "ingamejob"],
            scrapedAt: nowIso,
          });
        });

        await sleep(500);
      } catch (err) {
        console.warn(`[ingamejob] Failed ${pageUrl}:`, (err as Error).message);
      }
    }

    return results;
  }
}
