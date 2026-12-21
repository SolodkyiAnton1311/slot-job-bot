import fs from "node:fs";
import path from "node:path";
import { getDedupKey, type BotState, type JobPosting, type SavedJob } from "./types.js";

const DEFAULT_STATE: BotState = {
  seenKeys: {},
  seenUrls: {},
  mutedCompanies: [],
  savedJobs: [],
  paused: false,
  totalAlertsSent: 0,
};

export class StateStore {
  private state: BotState;

  constructor(private readonly filePath: string) {
    this.state = this.load();
  }

  private load(): BotState {
    try {
      if (!fs.existsSync(this.filePath)) {
        return structuredClone(DEFAULT_STATE);
      }
      const raw = fs.readFileSync(this.filePath, "utf-8");
      const parsed = JSON.parse(raw) as Partial<BotState>;
      return {
        ...structuredClone(DEFAULT_STATE),
        ...parsed,
        seenKeys: parsed.seenKeys ?? {},
        seenUrls: parsed.seenUrls ?? {},
        mutedCompanies: parsed.mutedCompanies ?? [],
        savedJobs: parsed.savedJobs ?? [],
      };
    } catch (err) {
      console.warn(`[store] Could not read ${this.filePath}, starting fresh:`, (err as Error).message);
      return structuredClone(DEFAULT_STATE);
    }
  }

  save(): void {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    this.pruneOldSeen(90);
    const tmpPath = `${this.filePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(this.state, null, 2), "utf-8");
    fs.renameSync(tmpPath, this.filePath);
  }

  private pruneOldSeen(maxAgeDays: number): void {
    const cutoff = Date.now() - maxAgeDays * 24 * 60 * 60 * 1000;
    for (const [k, ts] of Object.entries(this.state.seenKeys)) {
      if (Date.parse(ts) < cutoff) delete this.state.seenKeys[k];
    }
    for (const [u, ts] of Object.entries(this.state.seenUrls)) {
      if (Date.parse(ts) < cutoff) delete this.state.seenUrls[u];
    }
  }

  isSeen(job: JobPosting): boolean {
    const key = getDedupKey(job);
    return Boolean(this.state.seenKeys[key] || this.state.seenUrls[job.url]);
  }

  markSeen(job: JobPosting): void {
    const now = new Date().toISOString();
    this.state.seenKeys[getDedupKey(job)] = now;
    this.state.seenUrls[job.url] = now;
  }

  getMutedCompanies(): string[] {
    return this.state.mutedCompanies;
  }

  muteCompany(company: string): boolean {
    const clean = company.trim();
    if (!clean) return false;
    if (this.state.mutedCompanies.some((c) => c.toLowerCase() === clean.toLowerCase())) {
      return false;
    }
    this.state.mutedCompanies.push(clean);
    this.save();
    return true;
  }

  unmuteCompany(company: string): boolean {
    const before = this.state.mutedCompanies.length;
    this.state.mutedCompanies = this.state.mutedCompanies.filter(
      (c) => c.toLowerCase() !== company.trim().toLowerCase()
    );
    if (this.state.mutedCompanies.length !== before) {
      this.save();
      return true;
    }
    return false;
  }

  saveJob(job: SavedJob): boolean {
    if (this.state.savedJobs.some((s) => s.url === job.url)) return false;
    this.state.savedJobs.unshift(job);
    if (this.state.savedJobs.length > 50) {
      this.state.savedJobs = this.state.savedJobs.slice(0, 50);
    }
    this.save();
    return true;
  }

  getSavedJobs(): SavedJob[] {
    return this.state.savedJobs;
  }

  isPaused(): boolean {
    return this.state.paused;
  }

  setPaused(paused: boolean): void {
    this.state.paused = paused;
    this.save();
  }

  recordRun(
    stats: Record<string, { fetched: number; matched: number; error?: string }>,
    alertsSent: number
  ): void {
    this.state.lastRunAt = new Date().toISOString();
    this.state.lastRunStats = stats;
    this.state.totalAlertsSent += alertsSent;
    this.save();
  }

  getSnapshot(): BotState {
    return this.state;
  }
}
