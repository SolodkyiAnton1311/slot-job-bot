import type { JobPosting } from "../types.js";
import { fetchJson, sleep, type JobScraper } from "./base.js";

interface CvOnlineVacancy {
  id: number;
  positionTitle?: string;
  employerName?: string;
  townName?: string;
  salaryFrom?: number | null;
  salaryTo?: number | null;
  remoteWorkType?: string;
  publishDate?: string;
  positionContent?: string;
}

interface CvOnlineResponse {
  vacancies?: CvOnlineVacancy[];
}

const KEYWORDS = ["unity", "slot", "casino", "igaming", "game", "pixi"];

/**
 * Shared public JSON API scraper for Baltic job boards:
 * - cv.ee (Estonia)
 * - cv.lv (Latvia)
 * - cvonline.lt (Lithuania)
 */
export class CvOnlineScraper implements JobScraper {
  readonly name: string;

  constructor(
    name: string,
    private readonly baseUrl: string,
    private readonly countryName: string,
    private readonly langPrefix: string
  ) {
    this.name = name;
  }

  async fetchJobs(): Promise<JobPosting[]> {
    const results: JobPosting[] = [];
    const seenIds = new Set<number>();
    const nowIso = new Date().toISOString();

    for (const kw of KEYWORDS) {
      try {
        const url = `${this.baseUrl}/api/v1/vacancy-search-service/search?keywords[]=${encodeURIComponent(kw)}&limit=25`;
        const data = await fetchJson<CvOnlineResponse>(url);

        for (const v of data.vacancies ?? []) {
          if (!v.id || seenIds.has(v.id)) continue;
          seenIds.add(v.id);

          const title = (v.positionTitle ?? "").trim();
          if (!title) continue;

          const salaryRaw =
            v.salaryFrom || v.salaryTo
              ? `${v.salaryFrom ?? ""}-${v.salaryTo ?? ""} EUR`
              : "";
          const isRemote = (v.remoteWorkType ?? "").toUpperCase().includes("REMOTE");
          const location = [v.townName, this.countryName].filter(Boolean).join(", ");

          results.push({
            source: this.name,
            externalId: String(v.id),
            title,
            company: (v.employerName ?? "").trim() || `${this.countryName} Employer`,
            url: `${this.baseUrl}/${this.langPrefix}/vacancy/${v.id}`,
            location: isRemote ? `Remote, ${location}` : location,
            description: (v.positionContent ?? "").slice(0, 1200),
            salaryRaw,
            isRemote,
            hasRelocation: false,
            tags: [this.name, this.countryName.toLowerCase()],
            publishedAt: v.publishDate || undefined,
            scrapedAt: nowIso,
          });
        }

        await sleep(250);
      } catch (err) {
        console.warn(`[${this.name}] Keyword "${kw}" failed:`, (err as Error).message);
      }
    }

    return results;
  }
}
