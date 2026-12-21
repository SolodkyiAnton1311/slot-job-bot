import * as cheerio from "cheerio";
import type { JobPosting } from "../types.js";
import { cleanText, fetchText, sleep, type JobScraper } from "./base.js";

/**
 * Djinni.co — official RSS feeds using `all_keywords` (which actually filters by keyword,
 * unlike `keywords` which falls back to the unfiltered firehose).
 */
export class DjinniScraper implements JobScraper {
  readonly name = "djinni";

  private readonly feeds = [
    "https://djinni.co/jobs/rss/?all_keywords=Unity",
    "https://djinni.co/jobs/rss/?all_keywords=slot",
    "https://djinni.co/jobs/rss/?all_keywords=slots",
    "https://djinni.co/jobs/rss/?all_keywords=igaming",
    "https://djinni.co/jobs/rss/?all_keywords=casino",
    "https://djinni.co/jobs/rss/?all_keywords=pixi",
    "https://djinni.co/jobs/rss/?all_keywords=html5",
  ];

  async fetchJobs(): Promise<JobPosting[]> {
    const results: JobPosting[] = [];
    const seenUrls = new Set<string>();
    const nowIso = new Date().toISOString();

    for (const feedUrl of this.feeds) {
      try {
        const xml = await fetchText(feedUrl);
        const $ = cheerio.load(xml, { xmlMode: true });

        $("item").each((_, el) => {
          const item = $(el);
          const title = cleanText(item.find("title").first().text());
          const link = cleanText(item.find("link").first().text());
          if (!title || !link) return;

          const cleanUrl = link.split("?")[0];
          if (seenUrls.has(cleanUrl)) return;
          seenUrls.add(cleanUrl);

          const rawDesc = item.find("description").first().text();
          const description = cleanText(cheerio.load(rawDesc).text());
          const pubDate = cleanText(item.find("pubDate").first().text());
          const author = cleanText(item.find("author, dc\\:creator").first().text());

          // Extract company name from URL slug or author if present
          const companyMatch = cleanUrl.match(/\/jobs\/\d+-[^/]+/);
          const salaryMatch = description.match(
            /(\$\s?\d[\d\s,.]*(?:\s*(?:-|–|—|to)\s*\$?\s?\d[\d\s,.]*)?|\d[\d\s,.]*\s*(?:-|–|—)\s*\d[\d\s,.]*\s*(?:USD|EUR|\$|€))/i
          );

          const lower = `${title} ${description}`.toLowerCase();
          const idMatch = cleanUrl.match(/\/jobs\/(\d+)/);

          results.push({
            source: this.name,
            externalId: idMatch ? idMatch[1] : companyMatch?.[0] ?? cleanUrl,
            title,
            company: author || "Djinni Company",
            url: cleanUrl,
            location:
              lower.includes("remote") || lower.includes("віддалено") || lower.includes("удаленно")
                ? "Remote, Ukraine / EU"
                : "Ukraine / EU",
            description: description.slice(0, 2000),
            salaryRaw: salaryMatch ? cleanText(salaryMatch[1]) : "",
            isRemote:
              lower.includes("remote") ||
              lower.includes("віддалено") ||
              lower.includes("удаленно"),
            hasRelocation: lower.includes("relocation") || lower.includes("релокац"),
            tags: ["djinni"],
            publishedAt: pubDate || undefined,
            scrapedAt: nowIso,
          });
        });

        await sleep(300);
      } catch (err) {
        console.warn(`[djinni] Feed failed (${feedUrl}):`, (err as Error).message);
      }
    }

    return results;
  }
}
