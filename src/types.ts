export interface JobPosting {
  source: string;
  externalId: string;
  title: string;
  company: string;
  url: string;
  location: string;
  description: string;
  salaryRaw: string;
  salaryMinUsd?: number;
  salaryMaxUsd?: number;
  isRemote: boolean;
  hasRelocation: boolean;
  tags: string[];
  publishedAt?: string; // ISO string
  scrapedAt: string; // ISO string
}

export type SalaryStatus = "ok" | "below" | "undisclosed";

export type MatchCategory = "igaming" | "social_casino" | "unity";

export interface MatchResult {
  job: JobPosting;
  score: number; // 0..100
  accepted: boolean;
  category?: MatchCategory;
  reasons: string[];
  rejectReason?: string;
  matchedLocations: string[];
  matchedStack: string[];
  isKnownIgamingStudio: boolean;
  isSocialCasino: boolean;
  salaryStatus: SalaryStatus;
  aiSummary?: string;
}

export interface SavedJob {
  id: string;
  title: string;
  company: string;
  url: string;
  source: string;
  score: number;
  savedAt: string;
}

export interface BotState {
  seenKeys: Record<string, string>; // dedupKey -> ISO timestamp
  seenUrls: Record<string, string>; // url -> ISO timestamp
  mutedCompanies: string[];
  savedJobs: SavedJob[];
  paused: boolean;
  lastRunAt?: string;
  totalAlertsSent: number;
  lastRunStats?: Record<string, { fetched: number; matched: number; error?: string }>;
}

export function getDedupKey(job: Pick<JobPosting, "source" | "externalId" | "company" | "title">): string {
  const normCompany = job.company.toLowerCase().replace(/[^a-z0-9а-яёіїє]+/gi, "");
  const normTitle = job.title.toLowerCase().replace(/[^a-z0-9а-яёіїє]+/gi, "");
  if (normCompany && normTitle) {
    return `${normCompany}::${normTitle}`;
  }
  return `${job.source}::${job.externalId}`;
}
