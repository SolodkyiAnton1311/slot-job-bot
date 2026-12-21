import * as cheerio from "cheerio";
import type { JobPosting } from "../types.js";
import { cleanText, fetchText, sleep, type JobScraper } from "./base.js";

/**
 * Bulldogjob.pl — one of Poland's top IT job boards (Warsaw, Krakow, Remote, transparent salaries).
 */
export class BulldogJobScraper implements JobScraper {
  readonly name = "bulldogjob_pl";

  private readonly urls = [
    "https://bulldogjob.pl/companies/jobs/s/skills,Unity",
    "https://bulldogjob.pl/companies/jobs/s/skills,C%23",
    "https://bulldogjob.pl/companies/jobs/s/role,gamedev",
  ];

  async fetchJobs(): Promise<JobPosting[]> {
    const results: JobPosting[] = [];
    const seenUrls = new Set<string>();
    const nowIso = new Date().toISOString();

    for (const pageUrl of this.urls) {
      try {
        const html = await fetchText(pageUrl);
        const $ = cheerio.load(html);

        $("a[href*='/companies/jobs/']").each((_, el) => {
          const a = $(el);
          const href = a.attr("href") ?? "";
          const idMatch = href.match(/\/companies\/jobs\/(\d+[^/?#]*)/);
          if (!idMatch) return;

          const fullUrl = href.startsWith("http")
            ? href.split("?")[0]
            : `https://bulldogjob.pl${href.split("?")[0]}`;
          if (seenUrls.has(fullUrl)) return;

          const title = cleanText(a.find("h2, h3").first().text() || a.text());
          if (!title || title.length < 3 || title.length > 140) return;

          seenUrls.add(fullUrl);
          const cardText = cleanText(a.closest("article, li, div").text());
          const lower = cardText.toLowerCase();

          results.push({
            source: this.name,
            externalId: idMatch[1],
            title,
            company: "Bulldogjob Employer",
            url: fullUrl,
            location: lower.includes("remote") || lower.includes("zdalnie") ? "Remote, Poland" : "Poland",
            description: cardText.slice(0, 1200),
            salaryRaw:
              cardText.match(/(\d[\d\s,.]*\s*(?:-|–)\s*\d[\d\s,.]*\s*(?:PLN|zł|EUR|€|USD|\$))/i)?.[1] ?? "",
            isRemote: lower.includes("remote") || lower.includes("zdalnie"),
            hasRelocation: lower.includes("relocation") || lower.includes("relokac"),
            tags: ["poland", "bulldogjob_pl"],
            scrapedAt: nowIso,
          });
        });

        await sleep(300);
      } catch (err) {
        console.warn(`[bulldogjob_pl] Failed (${pageUrl}):`, (err as Error).message);
      }
    }

    return results;
  }
}

/**
 * JobsInMalta.com — Malta's #1 job board (huge iGaming & software engineering hub).
 */
export class JobsInMaltaScraper implements JobScraper {
  readonly name = "jobsinmalta_mt";

  private readonly urls = [
    "https://jobsinmalta.com/jobs?q=unity",
    "https://jobsinmalta.com/jobs?q=slot",
    "https://jobsinmalta.com/jobs?q=game+developer",
    "https://jobsinmalta.com/jobs?q=igaming+developer",
    "https://jobsinmalta.com/jobs?q=pixi",
  ];

  async fetchJobs(): Promise<JobPosting[]> {
    const results: JobPosting[] = [];
    const seenUrls = new Set<string>();
    const nowIso = new Date().toISOString();

    for (const pageUrl of this.urls) {
      try {
        const html = await fetchText(pageUrl);
        const $ = cheerio.load(html);

        $("a[href*='/job/']").each((_, el) => {
          const a = $(el);
          const href = a.attr("href") ?? "";
          const idMatch = href.match(/\/job\/[^/?#]+\/[^/?#]+-(\d+)$/);
          if (!idMatch) return;

          const fullUrl = href.startsWith("http")
            ? href.split("?")[0]
            : `https://jobsinmalta.com${href.split("?")[0]}`;
          if (seenUrls.has(fullUrl)) return;

          const card = a.closest("article, li, .job-card, .job-item, div");
          const title = cleanText(a.find("h2, h3, h4").first().text() || a.text());
          if (!title || title.length < 3 || title.length > 140) return;

          seenUrls.add(fullUrl);
          const cardText = cleanText(card.text());
          const lower = `${title} ${cardText}`.toLowerCase();

          results.push({
            source: this.name,
            externalId: idMatch[1],
            title,
            company: "Malta Employer",
            url: fullUrl,
            location: lower.includes("remote") ? "Remote, Malta" : "Malta",
            description: cardText.slice(0, 1200),
            salaryRaw:
              cardText.match(/(€\s?\d[\d\s,.]*(?:\s*(?:-|–)\s*€?\s?\d[\d\s,.]*)?|\d[\d\s,.]*\s*(?:-|–)\s*\d[\d\s,.]*\s*EUR)/i)?.[1] ?? "",
            isRemote: lower.includes("remote"),
            hasRelocation: lower.includes("relocation"),
            tags: ["malta", "jobsinmalta_mt"],
            scrapedAt: nowIso,
          });
        });

        await sleep(300);
      } catch (err) {
        console.warn(`[jobsinmalta_mt] Failed (${pageUrl}):`, (err as Error).message);
      }
    }

    return results;
  }
}

/**
 * GRSRecruitment.com — leading Cyprus & Malta IT / iGaming recruitment board.
 */
export class GrsRecruitmentScraper implements JobScraper {
  readonly name = "grs_cy_mt";

  private readonly urls = [
    "https://www.grsrecruitment.com/jobs/?q=unity",
    "https://www.grsrecruitment.com/jobs/?q=slot",
    "https://www.grsrecruitment.com/jobs/?q=igaming+developer",
    "https://www.grsrecruitment.com/jobs/?q=game+developer",
  ];

  async fetchJobs(): Promise<JobPosting[]> {
    const results: JobPosting[] = [];
    const seenUrls = new Set<string>();
    const nowIso = new Date().toISOString();

    for (const pageUrl of this.urls) {
      try {
        const html = await fetchText(pageUrl);
        const $ = cheerio.load(html);

        $("a[href*='/job/']").each((_, el) => {
          const a = $(el);
          const href = a.attr("href") ?? "";
          if (!href.endsWith(".aspx") || href.includes("/apply.aspx")) return;
          const idMatch = href.match(/-(\d+)\.aspx$/);
          if (!idMatch) return;

          const fullUrl = href.startsWith("http")
            ? href.split("?")[0]
            : `https://www.grsrecruitment.com${href.split("?")[0]}`;
          if (seenUrls.has(fullUrl)) return;

          const title = cleanText(a.find("h2, h3").first().text() || a.text());
          if (!title || title.length < 3 || title.length > 140) return;

          seenUrls.add(fullUrl);
          const cardText = cleanText(a.closest("article, li, div").text());
          const lower = `${title} ${cardText}`.toLowerCase();
          const location = lower.includes("malta")
            ? "Malta"
            : lower.includes("remote")
              ? "Remote, Cyprus / Malta"
              : "Cyprus";

          results.push({
            source: this.name,
            externalId: idMatch[1],
            title,
            company: "GRS Cyprus / Malta",
            url: fullUrl,
            location,
            description: cardText.slice(0, 1200),
            salaryRaw:
              cardText.match(/(€\s?\d[\d\s,.]*(?:\s*(?:-|–)\s*€?\s?\d[\d\s,.]*)?)/i)?.[1] ?? "",
            isRemote: lower.includes("remote"),
            hasRelocation: lower.includes("relocation"),
            tags: ["cyprus", "malta", "grs_cy_mt"],
            scrapedAt: nowIso,
          });
        });

        await sleep(300);
      } catch (err) {
        console.warn(`[grs_cy_mt] Failed (${pageUrl}):`, (err as Error).message);
      }
    }

    return results;
  }
}

/**
 * CVBankas.lt — Lithuania's largest job portal (Vilnius, Kaunas, Remote).
 */
export class CvBankasLtScraper implements JobScraper {
  readonly name = "cvbankas_lt";

  private readonly urls = [
    "https://www.cvbankas.lt/?keyw=unity",
    "https://www.cvbankas.lt/?keyw=game+developer",
    "https://www.cvbankas.lt/?keyw=igaming",
    "https://www.cvbankas.lt/?keyw=slot",
  ];

  async fetchJobs(): Promise<JobPosting[]> {
    const results: JobPosting[] = [];
    const seenUrls = new Set<string>();
    const nowIso = new Date().toISOString();

    for (const pageUrl of this.urls) {
      try {
        const html = await fetchText(pageUrl);
        const $ = cheerio.load(html);

        $("a[href*='cvbankas.lt/']").each((_, el) => {
          const a = $(el);
          const href = a.attr("href") ?? "";
          const idMatch = href.match(/cvbankas\.lt\/[^/?#]+\/(\d+-\d+)$/);
          if (!idMatch) return;

          const fullUrl = href.split("?")[0];
          if (seenUrls.has(fullUrl)) return;

          const title = cleanText(a.find("h3, h2").first().text() || a.text());
          if (!title || title.length < 3 || title.length > 140) return;

          seenUrls.add(fullUrl);
          const cardText = cleanText(a.closest("article, li, div").text());
          const lower = cardText.toLowerCase();

          results.push({
            source: this.name,
            externalId: idMatch[1],
            title,
            company: "Lithuania Employer",
            url: fullUrl,
            location: lower.includes("remote") || lower.includes("nuotolin") ? "Remote, Lithuania" : "Vilnius, Lithuania",
            description: cardText.slice(0, 1200),
            salaryRaw:
              cardText.match(/(\d[\d\s,.]*\s*(?:-|–)\s*\d[\d\s,.]*\s*€|\d[\d\s,.]*\s*€)/i)?.[1] ?? "",
            isRemote: lower.includes("remote") || lower.includes("nuotolin"),
            hasRelocation: lower.includes("relocation"),
            tags: ["lithuania", "cvbankas_lt"],
            scrapedAt: nowIso,
          });
        });

        await sleep(300);
      } catch (err) {
        console.warn(`[cvbankas_lt] Failed (${pageUrl}):`, (err as Error).message);
      }
    }

    return results;
  }
}

/**
 * CVKeskus.ee — Estonia's largest job portal (Tallinn, Tartu, Remote).
 */
export class CvKeskusEeScraper implements JobScraper {
  readonly name = "cvkeskus_ee";

  private readonly urls = [
    "https://www.cvkeskus.ee/toopakkumised?op=search&search%5Bkeyword%5D=unity",
    "https://www.cvkeskus.ee/toopakkumised?op=search&search%5Bkeyword%5D=igaming",
    "https://www.cvkeskus.ee/toopakkumised?op=search&search%5Bkeyword%5D=game+developer",
  ];

  async fetchJobs(): Promise<JobPosting[]> {
    const results: JobPosting[] = [];
    const seenUrls = new Set<string>();
    const nowIso = new Date().toISOString();

    for (const pageUrl of this.urls) {
      try {
        const html = await fetchText(pageUrl);
        const $ = cheerio.load(html);

        $("a[href]").each((_, el) => {
          const a = $(el);
          const href = a.attr("href") ?? "";
          if (href.includes("thmb-") || !/^\/[a-z0-9-]+-(\d{6,})$/i.test(href.split("?")[0])) {
            return;
          }
          const idMatch = href.match(/-(\d{6,})$/);
          if (!idMatch) return;

          const fullUrl = `https://www.cvkeskus.ee${href.split("?")[0]}`;
          if (seenUrls.has(fullUrl)) return;

          const title = cleanText(a.find("h2, h3").first().text() || a.text());
          if (!title || title.length < 3 || title.length > 140) return;

          seenUrls.add(fullUrl);
          const cardText = cleanText(a.closest("article, li, div").text());
          const lower = cardText.toLowerCase();

          results.push({
            source: this.name,
            externalId: idMatch[1],
            title,
            company: "Estonia Employer",
            url: fullUrl,
            location: lower.includes("remote") || lower.includes("kaugtöö") ? "Remote, Estonia" : "Tallinn, Estonia",
            description: cardText.slice(0, 1200),
            salaryRaw:
              cardText.match(/(\d[\d\s,.]*\s*(?:-|–)\s*\d[\d\s,.]*\s*€|\d[\d\s,.]*\s*€)/i)?.[1] ?? "",
            isRemote: lower.includes("remote") || lower.includes("kaugtöö"),
            hasRelocation: lower.includes("relocation"),
            tags: ["estonia", "cvkeskus_ee"],
            scrapedAt: nowIso,
          });
        });

        await sleep(300);
      } catch (err) {
        console.warn(`[cvkeskus_ee] Failed (${pageUrl}):`, (err as Error).message);
      }
    }

    return results;
  }
}

/**
 * VisiDarbi.lv — Latvia's largest job aggregator (Riga, Remote).
 */
export class VisiDarbiLvScraper implements JobScraper {
  readonly name = "visidarbi_lv";

  private readonly urls = [
    "https://www.visidarbi.lv/darba-sludinajumi/unity",
    "https://www.visidarbi.lv/darba-sludinajumi/game-developer",
    "https://www.visidarbi.lv/darba-sludinajumi/igaming",
  ];

  async fetchJobs(): Promise<JobPosting[]> {
    const results: JobPosting[] = [];
    const seenUrls = new Set<string>();
    const nowIso = new Date().toISOString();

    for (const pageUrl of this.urls) {
      try {
        const html = await fetchText(pageUrl);
        const $ = cheerio.load(html);

        $("a[href*='/darba-sludinajums/']").each((_, el) => {
          const a = $(el);
          const href = a.attr("href") ?? "";
          const idMatch = href.match(/\/darba-sludinajums\/[^/?#]+\/([a-z0-9]+)/i);
          if (!idMatch) return;

          const fullUrl = href.startsWith("http")
            ? href.split("?")[0]
            : `https://www.visidarbi.lv${href.split("?")[0]}`;
          if (seenUrls.has(fullUrl)) return;

          const title = cleanText(a.find("h2, h3").first().text() || a.text());
          if (!title || title.length < 3 || title.length > 140) return;

          seenUrls.add(fullUrl);
          const cardText = cleanText(a.closest("article, li, div").text());
          const lower = cardText.toLowerCase();

          results.push({
            source: this.name,
            externalId: idMatch[1],
            title,
            company: "Latvia Employer",
            url: fullUrl,
            location: lower.includes("remote") || lower.includes("attālin") ? "Remote, Latvia" : "Riga, Latvia",
            description: cardText.slice(0, 1200),
            salaryRaw:
              cardText.match(/(\d[\d\s,.]*\s*(?:-|–)\s*\d[\d\s,.]*\s*(?:€|EUR))/i)?.[1] ?? "",
            isRemote: lower.includes("remote") || lower.includes("attālin"),
            hasRelocation: lower.includes("relocation"),
            tags: ["latvia", "visidarbi_lv"],
            scrapedAt: nowIso,
          });
        });

        await sleep(300);
      } catch (err) {
        console.warn(`[visidarbi_lv] Failed (${pageUrl}):`, (err as Error).message);
      }
    }

    return results;
  }
}
