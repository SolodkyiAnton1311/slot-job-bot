import * as cheerio from "cheerio";
import type { JobPosting } from "../types.js";
import { cleanText, fetchText, sleep, type JobScraper } from "./base.js";

interface LinkedInQuery {
  keywords: string;
  location: string;
}

// Focused queries covering Anton's exact niche (slots / iGaming, Unity & HTML5/PixiJS)
// across Poland, Malta, Cyprus, Baltics, Ukraine, Georgia, Armenia & European Union.
const LINKEDIN_QUERIES: LinkedInQuery[] = [
  { keywords: "slot developer", location: "European Union" },
  { keywords: "PixiJS OR HTML5 game developer", location: "European Union" },
  { keywords: "Unity developer", location: "European Union" },
  { keywords: "Unity OR slot OR igaming OR HTML5 developer", location: "Poland" },
  { keywords: "Unity OR slot OR igaming OR PixiJS OR HTML5 OR Front-End Gaming", location: "Malta" },
  { keywords: "Unity OR slot OR igaming OR PixiJS OR HTML5 OR Front-End Gaming", location: "Cyprus" },
  { keywords: "Unity OR slot OR igaming developer", location: "Ukraine" },
  { keywords: "Unity OR slot OR casino developer", location: "Georgia" },
  { keywords: "Unity OR slot OR casino developer", location: "Armenia" },
  { keywords: "Unity OR slot OR casino developer", location: "Lithuania" },
  { keywords: "Unity OR slot OR casino developer", location: "Latvia" },
  { keywords: "Unity OR slot OR casino developer", location: "Estonia" },
  { keywords: "Unity OR slot OR igaming developer", location: "Serbia" },
  { keywords: "Unity OR slot OR igaming developer", location: "Kazakhstan" },
];

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const SUBDOMAIN_COUNTRY_MAP: Record<string, string> = {
  pl: "Poland",
  lt: "Lithuania",
  lv: "Latvia",
  ee: "Estonia",
  ua: "Ukraine",
  mt: "Malta",
  cy: "Cyprus",
  ge: "Georgia",
  am: "Armenia",
  kz: "Kazakhstan",
  uz: "Uzbekistan",
  md: "Moldova",
  az: "Azerbaijan",
  kg: "Kyrgyzstan",
  il: "Israel",
  rs: "Serbia",
  me: "Montenegro",
  ru: "Russia",
  by: "Belarus",
  pt: "Portugal",
  fr: "France",
  es: "Spain",
  de: "Germany",
  se: "Sweden",
  bg: "Bulgaria",
  ro: "Romania",
  gr: "Greece",
  at: "Austria",
  be: "Belgium",
  uk: "United Kingdom",
};

export class LinkedInScraper implements JobScraper {
  readonly name = "linkedin";

  private async fetchWithRetry(url: string, maxAttempts = 2): Promise<string> {
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        return await fetchText(url, {
          "Accept-Language": "en-US,en;q=0.9",
        });
      } catch (err) {
        const msg = (err as Error).message;
        const isRateLimit = msg.includes("429");
        if (attempt < maxAttempts && isRateLimit) {
          await sleep(6000 + Math.floor(Math.random() * 2500));
          continue;
        }
        throw err;
      }
    }
    throw new Error("Exhausted LinkedIn retries");
  }

  async fetchJobs(): Promise<JobPosting[]> {
    const results: JobPosting[] = [];
    const seenIds = new Set<string>();
    const nowIso = new Date().toISOString();

    // Pick 6 randomized queries per run so every country is checked several times a day
    // while keeping total GitHub Actions run time under 1 billed minute and avoiding HTTP 429.
    const queries = shuffle(LINKEDIN_QUERIES).slice(0, 6);

    for (const q of queries) {
      try {
        const params = new URLSearchParams({
          keywords: q.keywords,
          location: q.location,
          f_TPR: "r1209600", // Past 14 days (2 weeks)
          sortBy: "DD", // Most recent
          start: "0",
        });

        const url = `https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search?${params.toString()}`;
        const html = await this.fetchWithRetry(url, 2);

        const $ = cheerio.load(html);
        $("li").each((_, el) => {
          const card = $(el);
          const linkEl = card.find("a.base-card__full-link").first();
          const rawUrl = linkEl.attr("href")?.trim() ?? "";
          if (!rawUrl) return;

          const cleanUrl = rawUrl.split("?")[0];
          const idMatch = cleanUrl.match(/(\d+)\/?$/);
          const externalId = idMatch ? idMatch[1] : cleanUrl;
          if (seenIds.has(externalId)) return;
          seenIds.add(externalId);

          const title = cleanText(card.find("h3.base-search-card__title").text());
          const company = cleanText(card.find("h4.base-search-card__subtitle").text());
          const location =
            cleanText(card.find("span.job-search-card__location").text()) || q.location;
          const timeEl = card.find("time").first();
          const publishedAt = timeEl.attr("datetime") || undefined;

          if (!title) return;

          const lowerLoc = location.toLowerCase();
          const hostSub = new URL(cleanUrl).hostname.split(".")[0];
          const enrichedLocation =
            lowerLoc === "european union" && SUBDOMAIN_COUNTRY_MAP[hostSub]
              ? SUBDOMAIN_COUNTRY_MAP[hostSub]
              : location;

          results.push({
            source: this.name,
            externalId,
            title,
            company: company || "Unknown",
            url: cleanUrl,
            location: enrichedLocation,
            description: "",
            salaryRaw: "",
            isRemote: lowerLoc.includes("remote"),
            hasRelocation: false,
            tags: [],
            publishedAt,
            scrapedAt: nowIso,
          });
        });

        // Polite delay with jitter (2.2s - 3.0s) to avoid HTTP 429 rate-limiting
        await sleep(2200 + Math.floor(Math.random() * 800));
      } catch (err) {
        console.warn(
          `[linkedin] Query "${q.keywords}" (${q.location}) failed:`,
          (err as Error).message
        );
        await sleep(3000);
      }
    }

    return results;
  }
}
