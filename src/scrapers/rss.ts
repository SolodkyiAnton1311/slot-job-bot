import * as cheerio from "cheerio";
import type { JobPosting } from "../types.js";
import { cleanText, fetchText, type JobScraper } from "./base.js";

/**
 * Generic RSS / Atom feed scraper so the user can plug in any extra job board feeds
 * (e.g., Remotive, WeWorkRemotely, Google Alerts RSS, custom iGaming boards).
 */
export class CustomRssScraper implements JobScraper {
  readonly name = "rss";

  constructor(private readonly feedUrls: string[]) {}

  async fetchJobs(): Promise<JobPosting[]> {
    const results: JobPosting[] = [];
    const nowIso = new Date().toISOString();

    for (const feedUrl of this.feedUrls) {
      try {
        const xml = await fetchText(feedUrl);
        const $ = cheerio.load(xml, { xmlMode: true });

        $("item, entry").each((_, el) => {
          const item = $(el);
          const title = cleanText(item.find("title").first().text());
          const link =
            cleanText(item.find("link").first().text()) ||
            item.find("link").first().attr("href") ||
            "";
          if (!title || !link) return;

          const description = cleanText(
            cheerio.load(item.find("description, summary, content").first().text()).text()
          );
          const pubDate = cleanText(item.find("pubDate, published, updated").first().text());
          const company =
            cleanText(item.find("dc\\:creator, author name, author").first().text()) ||
            new URL(feedUrl).hostname;

          const lower = `${title} ${description}`.toLowerCase();

          results.push({
            source: `rss:${new URL(feedUrl).hostname}`,
            externalId: link,
            title,
            company,
            url: link,
            location: lower.includes("remote") ? "Remote" : "",
            description: description.slice(0, 1200),
            salaryRaw: "",
            isRemote: lower.includes("remote"),
            hasRelocation: lower.includes("relocation"),
            tags: ["rss"],
            publishedAt: pubDate || undefined,
            scrapedAt: nowIso,
          });
        });
      } catch (err) {
        console.warn(`[rss] Failed ${feedUrl}:`, (err as Error).message);
      }
    }

    return results;
  }
}
