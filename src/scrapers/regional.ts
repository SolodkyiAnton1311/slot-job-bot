import * as cheerio from "cheerio";
import type { JobPosting } from "../types.js";
import { cleanText, fetchText, sleep, type JobScraper } from "./base.js";

/**
 * Staff.am — Armenia's main IT & iGaming job board (Digitain, BetConstruct, Galaxsys, Pascal Gaming, etc.).
 */
export class StaffAmScraper implements JobScraper {
  readonly name = "staff_am";

  private readonly urls = [
    "https://staff.am/en/jobs?key_word=unity",
    "https://staff.am/en/jobs?key_word=slot",
    "https://staff.am/en/jobs?key_word=igaming",
    "https://staff.am/en/jobs?key_word=game",
  ];

  async fetchJobs(): Promise<JobPosting[]> {
    const results: JobPosting[] = [];
    const seenUrls = new Set<string>();
    const nowIso = new Date().toISOString();

    for (const pageUrl of this.urls) {
      try {
        const html = await fetchText(pageUrl);
        const $ = cheerio.load(html);

        $("a[href*='/en/jobs/']").each((_, el) => {
          const a = $(el);
          const href = a.attr("href") ?? "";
          if (
            !href.startsWith("/en/jobs/") ||
            href.includes("/categories/") ||
            href.split("/").length < 5
          ) {
            return;
          }

          const fullUrl = `https://staff.am${href.split("?")[0]}`;
          if (seenUrls.has(fullUrl)) return;

          const card = a.closest("article, li, div");
          const title = cleanText(a.find("h2, h3, p").first().text() || a.text());
          if (!title || title.length < 3 || title.length > 140) return;

          seenUrls.add(fullUrl);
          const cardText = cleanText(card.text());
          const lower = cardText.toLowerCase();

          results.push({
            source: this.name,
            externalId: fullUrl.split("/").pop() ?? fullUrl,
            title,
            company: "Staff.am Employer",
            url: fullUrl,
            location: lower.includes("remote") ? "Remote, Armenia" : "Yerevan, Armenia",
            description: cardText.slice(0, 1200),
            salaryRaw: "",
            isRemote: lower.includes("remote"),
            hasRelocation: lower.includes("relocation"),
            tags: ["armenia", "staff_am"],
            scrapedAt: nowIso,
          });
        });

        await sleep(300);
      } catch (err) {
        console.warn(`[staff_am] Failed (${pageUrl}):`, (err as Error).message);
      }
    }

    return results;
  }
}

/**
 * HelloWorld.rs — Serbia's #1 IT & GameDev job board (Belgrade, Novi Sad, Remote).
 */
export class HelloWorldRsScraper implements JobScraper {
  readonly name = "helloworld_rs";

  private readonly urls = [
    "https://www.helloworld.rs/oglasi-za-posao/unity",
    "https://www.helloworld.rs/oglasi-za-posao/game-developer",
    "https://www.helloworld.rs/oglasi-za-posao/igaming",
    "https://www.helloworld.rs/oglasi-za-posao/slot",
  ];

  async fetchJobs(): Promise<JobPosting[]> {
    const results: JobPosting[] = [];
    const seenUrls = new Set<string>();
    const nowIso = new Date().toISOString();

    for (const pageUrl of this.urls) {
      try {
        const html = await fetchText(pageUrl);
        const $ = cheerio.load(html);

        $("a[href*='/posao/']").each((_, el) => {
          const a = $(el);
          const href = a.attr("href") ?? "";
          if (!href.includes("/posao/") || href.includes("/posao/logo/")) return;

          const parts = href.split("?")[0].split("/").filter(Boolean);
          if (parts.length < 4 || !/^\d+$/.test(parts[parts.length - 1])) return;

          const fullUrl = href.startsWith("http")
            ? href.split("?")[0]
            : `https://www.helloworld.rs${href.split("?")[0]}`;
          if (seenUrls.has(fullUrl)) return;

          const title = cleanText(a.text()) || parts[1].replace(/-/g, " ");
          if (!title || title.length < 3) return;

          seenUrls.add(fullUrl);
          const company = decodeURIComponent(parts[2]).replace(/-/g, " ");
          const cardText = cleanText(a.closest("article, div").text());
          const lower = cardText.toLowerCase();

          results.push({
            source: this.name,
            externalId: parts[parts.length - 1],
            title,
            company: company || "Serbia IT Employer",
            url: fullUrl,
            location:
              lower.includes("remote") || lower.includes("rad od kuće")
                ? "Remote, Serbia"
                : "Belgrade, Serbia",
            description: cardText.slice(0, 1200),
            salaryRaw:
              cardText.match(/(\d[\d\s,.]*\s*(?:-|–)\s*\d[\d\s,.]*\s*(?:EUR|€|USD|\$))/i)?.[1] ?? "",
            isRemote: lower.includes("remote") || lower.includes("rad od kuće"),
            hasRelocation: lower.includes("relocation"),
            tags: ["serbia", "helloworld_rs"],
            scrapedAt: nowIso,
          });
        });

        await sleep(300);
      } catch (err) {
        console.warn(`[helloworld_rs] Failed (${pageUrl}):`, (err as Error).message);
      }
    }

    return results;
  }
}

/**
 * HR.ge — Georgia's major job board (Tbilisi, Batumi — Evolution, SmartSoft, Spribe, Playtech).
 */
export class HrGeScraper implements JobScraper {
  readonly name = "hr_ge";

  private readonly urls = [
    "https://www.hr.ge/search-posting?q=unity",
    "https://www.hr.ge/search-posting?q=slot",
    "https://www.hr.ge/search-posting?q=igaming",
    "https://www.hr.ge/search-posting?q=casino",
    "https://www.hr.ge/search-posting?q=game%20developer",
  ];

  async fetchJobs(): Promise<JobPosting[]> {
    const results: JobPosting[] = [];
    const seenUrls = new Set<string>();
    const nowIso = new Date().toISOString();

    for (const pageUrl of this.urls) {
      try {
        const html = await fetchText(pageUrl);
        const $ = cheerio.load(html);

        $("a[href*='/announcement/']").each((_, el) => {
          const a = $(el);
          const href = a.attr("href") ?? "";
          const idMatch = href.match(/\/announcement\/(\d+)/);
          if (!idMatch) return;

          const fullUrl = href.startsWith("http")
            ? href.split("?")[0]
            : `https://www.hr.ge${href.split("?")[0]}`;
          if (seenUrls.has(fullUrl)) return;

          const title = cleanText(a.text());
          if (!title || title.length < 3) return;

          seenUrls.add(fullUrl);
          const cardText = cleanText(a.closest("article, li, div").text());
          const lower = cardText.toLowerCase();

          results.push({
            source: this.name,
            externalId: idMatch[1],
            title,
            company: "Georgia Employer",
            url: fullUrl,
            location: lower.includes("remote") ? "Remote, Georgia" : "Tbilisi, Georgia",
            description: cardText.slice(0, 1200),
            salaryRaw: "",
            isRemote: lower.includes("remote"),
            hasRelocation: lower.includes("relocation"),
            tags: ["georgia", "hr_ge"],
            scrapedAt: nowIso,
          });
        });

        await sleep(300);
      } catch (err) {
        console.warn(`[hr_ge] Failed (${pageUrl}):`, (err as Error).message);
      }
    }

    return results;
  }
}

/**
 * Rabota.md — Moldova's #1 job board (Chisinau, Remote).
 */
export class RabotaMdScraper implements JobScraper {
  readonly name = "rabota_md";

  private readonly urls = [
    "https://www.rabota.md/ru/jobs-moldova-it",
    "https://www.rabota.md/ru/jobs-unity",
    "https://www.rabota.md/ru/jobs-game-developer",
    "https://www.rabota.md/ru/jobs-slot",
    "https://www.rabota.md/ru/jobs-igaming",
  ];

  async fetchJobs(): Promise<JobPosting[]> {
    const results: JobPosting[] = [];
    const seenUrls = new Set<string>();
    const nowIso = new Date().toISOString();

    for (const pageUrl of this.urls) {
      try {
        const html = await fetchText(pageUrl);
        const $ = cheerio.load(html);

        $("a[href*='/locuri-de-munca/']").each((_, el) => {
          const a = $(el);
          const href = a.attr("href") ?? "";
          const idMatch = href.match(/\/locuri-de-munca\/[^/?#]+\/(\d+)/);
          if (!idMatch) return;

          const fullUrl = href.startsWith("http")
            ? href.split("?")[0]
            : `https://www.rabota.md${href.split("?")[0]}`;
          if (seenUrls.has(fullUrl)) return;

          const title = cleanText(a.text());
          if (!title || title.length < 3) return;

          seenUrls.add(fullUrl);
          const cardText = cleanText(a.closest("article, li, div").text());
          const lower = cardText.toLowerCase();

          results.push({
            source: this.name,
            externalId: idMatch[1],
            title,
            company: "Moldova Employer",
            url: fullUrl,
            location:
              lower.includes("remote") || lower.includes("удален")
                ? "Remote, Moldova"
                : "Chisinau, Moldova",
            description: cardText.slice(0, 1200),
            salaryRaw:
              cardText.match(/(\d[\d\s,.]*\s*(?:-|–)\s*\d[\d\s,.]*\s*(?:EUR|€|USD|\$))/i)?.[1] ?? "",
            isRemote: lower.includes("remote") || lower.includes("удален"),
            hasRelocation: lower.includes("relocation") || lower.includes("релокац"),
            tags: ["moldova", "rabota_md"],
            scrapedAt: nowIso,
          });
        });

        await sleep(300);
      } catch (err) {
        console.warn(`[rabota_md] Failed (${pageUrl}):`, (err as Error).message);
      }
    }

    return results;
  }
}

/**
 * CyprusWork.com — Cyprus IT & Gaming/iGaming job board (Limassol, Nicosia, Larnaca, Remote).
 */
export class CyprusWorkScraper implements JobScraper {
  readonly name = "cypruswork_cy";

  private readonly urls = [
    "https://www.cypruswork.com/job-category/gaming/",
    "https://www.cypruswork.com/jobs/?q=unity",
    "https://www.cypruswork.com/jobs/?q=igaming",
  ];

  async fetchJobs(): Promise<JobPosting[]> {
    const results: JobPosting[] = [];
    const seenUrls = new Set<string>();
    const nowIso = new Date().toISOString();

    for (const pageUrl of this.urls) {
      try {
        const html = await fetchText(pageUrl);
        const $ = cheerio.load(html);

        $("a[href*='cypruswork.com/job/']").each((_, el) => {
          const a = $(el);
          const href = a.attr("href") ?? "";
          const idMatch = href.match(/cypruswork\.com\/job\/(\d+)\//);
          if (!idMatch) return;

          const fullUrl = href.split("?")[0];
          if (seenUrls.has(fullUrl)) return;

          const card = a.closest("article, li, .job_listing, div");
          const title = cleanText(a.find("h2, h3, h4").first().text() || a.text());
          if (!title || title.length < 3 || title.length > 140) return;

          seenUrls.add(fullUrl);
          const cardText = cleanText(card.text());
          const lower = `${title} ${cardText}`.toLowerCase();

          results.push({
            source: this.name,
            externalId: idMatch[1],
            title,
            company: "Cyprus Employer",
            url: fullUrl,
            location: lower.includes("remote") ? "Remote, Cyprus" : "Limassol, Cyprus",
            description: cardText.slice(0, 1200),
            salaryRaw:
              cardText.match(/(\d[\d\s,.]*\s*(?:-|–)\s*\d[\d\s,.]*\s*(?:EUR|€|USD|\$))/i)?.[1] ?? "",
            isRemote: lower.includes("remote"),
            hasRelocation: lower.includes("relocation"),
            tags: ["cyprus", "cypruswork_cy"],
            scrapedAt: nowIso,
          });
        });

        await sleep(1500);
      } catch (err) {
        console.warn(`[cypruswork_cy] Failed (${pageUrl}):`, (err as Error).message);
      }
    }

    return results;
  }
}
