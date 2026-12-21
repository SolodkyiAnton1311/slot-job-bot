import * as cheerio from "cheerio";
import type { JobPosting } from "../types.js";
import { cleanText, fetchText, sleep, type JobScraper } from "./base.js";

/**
 * Parses DOU RSS title format:
 * e.g. "Senior Unity Developer в Evoplay, Київ, віддалено"
 * or   "Unity Developer at Playtika, Warsaw, remote"
 */
function parseDouTitle(rawTitle: string): {
  title: string;
  company: string;
  location: string;
} {
  // Split title and "в / at Company, City..."
  const match = rawTitle.match(/^(.+?)\s+(?:в|at)\s+(.+)$/i);
  if (!match) {
    return { title: rawTitle, company: "DOU Employer", location: "" };
  }

  const title = cleanText(match[1]);
  const rest = cleanText(match[2]);
  const parts = rest.split(",").map((p) => cleanText(p)).filter(Boolean);
  const company = parts[0] || "DOU Employer";
  const location = parts.slice(1).join(", ");

  return { title, company, location };
}

async function fetchDouFeeds(
  sourceName: string,
  feedUrls: string[],
  defaultLocation: string
): Promise<JobPosting[]> {
  const results: JobPosting[] = [];
  const seenUrls = new Set<string>();
  const nowIso = new Date().toISOString();

  for (const feedUrl of feedUrls) {
    try {
      const xml = await fetchText(feedUrl);
      const $ = cheerio.load(xml, { xmlMode: true });

      $("item").each((_, el) => {
        const item = $(el);
        const rawTitle = cleanText(item.find("title").first().text());
        const link = cleanText(item.find("link").first().text());
        if (!rawTitle || !link) return;

        const cleanUrl = link.split("?")[0];
        if (seenUrls.has(cleanUrl)) return;
        seenUrls.add(cleanUrl);

        const { title, company, location } = parseDouTitle(rawTitle);
        const rawDesc = item.find("description").first().text();
        const description = cleanText(cheerio.load(rawDesc).text());
        const pubDate = cleanText(item.find("pubDate").first().text());

        const combined = `${rawTitle} ${description}`.toLowerCase();
        const isRemote =
          combined.includes("віддалено") ||
          combined.includes("удаленно") ||
          combined.includes("удалённо") ||
          combined.includes("remote");
        const hasRelocation =
          combined.includes("релокац") || combined.includes("relocation");

        const salaryMatch = description.match(
          /([$€]\s?\d[\d\s,.]*(?:\s*(?:-|–|—)\s*[$€]?\s?\d[\d\s,.]*)?|\d[\d\s,.]*\s*(?:-|–|—)\s*\d[\d\s,.]*\s*(?:USD|EUR|\$|€))/i
        );

        results.push({
          source: sourceName,
          externalId: cleanUrl,
          title,
          company,
          url: cleanUrl,
          location: location || (isRemote ? `Remote, ${defaultLocation}` : defaultLocation),
          description: description.slice(0, 1500),
          salaryRaw: salaryMatch ? cleanText(salaryMatch[1]) : "",
          isRemote,
          hasRelocation,
          tags: [sourceName],
          publishedAt: pubDate || undefined,
          scrapedAt: nowIso,
        });
      });

      await sleep(300);
    } catch (err) {
      console.warn(`[${sourceName}] Feed failed (${feedUrl}):`, (err as Error).message);
    }
  }

  return results;
}

/**
 * DOU.ua (jobs.dou.ua) — official RSS feeds for Unity, slots, iGaming, casino, HTML5/PixiJS.
 */
export class DouUaScraper implements JobScraper {
  readonly name = "dou_ua";

  private readonly feeds = [
    "https://jobs.dou.ua/vacancies/feeds/?category=Unity",
    "https://jobs.dou.ua/vacancies/feeds/?search=slot",
    "https://jobs.dou.ua/vacancies/feeds/?search=igaming",
    "https://jobs.dou.ua/vacancies/feeds/?search=casino",
    "https://jobs.dou.ua/vacancies/feeds/?search=pixi",
  ];

  async fetchJobs(): Promise<JobPosting[]> {
    return fetchDouFeeds(this.name, this.feeds, "Ukraine");
  }
}

/**
 * DOU.eu (dou.eu/jobs) — European IT & GameDev jobs board from DOU (Poland, EU, Remote).
 * Parses public HTML job listing cards (/jobs/<hex-id>).
 */
export class DouEuScraper implements JobScraper {
  readonly name = "dou_eu";

  private readonly urls = [
    "https://dou.eu/jobs/?q=slot",
    "https://dou.eu/jobs/?q=igaming",
    "https://dou.eu/jobs/?q=casino",
    "https://dou.eu/jobs/?q=unity",
    "https://dou.eu/jobs/?q=pixi",
    "https://dou.eu/jobs/",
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
          if (!/^\/jobs\/[0-9a-f]{8,}/i.test(href) && !/dou\.eu\/jobs\/[0-9a-f]{8,}/i.test(href)) {
            return;
          }

          const fullUrl = href.startsWith("http")
            ? href.split("?")[0]
            : `https://dou.eu${href.split("?")[0]}`;
          if (seenUrls.has(fullUrl)) return;

          const title = cleanText(a.text());
          if (!title || title.length < 3) return;
          seenUrls.add(fullUrl);

          const card = a.closest("article, li, .job-card, .vacancy, div.border, div.p-4, div");
          const cardText = cleanText(card.text());
          const company = cleanText(
            card.find("a[href*='/companies/'], .company, [class*='company']").first().text()
          );
          const location = cleanText(
            card.find(".location, .city, [class*='location']").first().text()
          );
          const salaryMatch = cardText.match(
            /([$€]\s?\d[\d\s,.]*(?:\s*(?:-|–|—)\s*[$€]?\s?\d[\d\s,.]*)?|\d[\d\s,.]*\s*(?:-|–|—)\s*\d[\d\s,.]*\s*(?:PLN|zł|USD|EUR|\$|€))/i
          );

          const lower = cardText.toLowerCase();
          const idMatch = fullUrl.match(/\/jobs\/([0-9a-f]+)/i);

          results.push({
            source: this.name,
            externalId: idMatch ? idMatch[1] : fullUrl,
            title,
            company: company && company !== title ? company : "DOU.eu Employer",
            url: fullUrl,
            location: location || (lower.includes("remote") || lower.includes("zdalnie") ? "Remote, Poland" : "Poland / EU"),
            description: cardText.slice(0, 1500),
            salaryRaw: salaryMatch ? cleanText(salaryMatch[1]) : "",
            isRemote:
              lower.includes("remote") ||
              lower.includes("zdalnie") ||
              lower.includes("віддалено"),
            hasRelocation: lower.includes("relocation") || lower.includes("relokac"),
            tags: ["dou_eu", "poland"],
            scrapedAt: nowIso,
          });
        });

        await sleep(300);
      } catch (err) {
        console.warn(`[dou_eu] Failed (${pageUrl}):`, (err as Error).message);
      }
    }

    return results;
  }
}
