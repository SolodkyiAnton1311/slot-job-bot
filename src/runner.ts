import type { Bot } from "grammy";
import type { AppConfig } from "./config.js";
import { fetchFullDescription, generateCoverLetter, isExpiredJobText } from "./coverLetter.js";
import { refineWithGemini } from "./llmFilter.js";
import { evaluateJob } from "./matcher.js";
import { buildScrapers } from "./scrapers/index.js";
import { sleep } from "./scrapers/base.js";
import type { StateStore } from "./store.js";
import { sendJobAlert } from "./telegram.js";
import type { MatchResult } from "./types.js";

export interface RunSummary {
  totalFetched: number;
  newAlerts: number;
  matches: MatchResult[];
  perSource: Record<string, { fetched: number; matched: number; error?: string }>;
}

export async function runCheckCycle(options: {
  config: AppConfig;
  store: StateStore;
  bot?: Bot;
  dryRun?: boolean;
}): Promise<RunSummary> {
  const { config, store, bot, dryRun = false } = options;
  const scrapers = buildScrapers(config);
  const muted = store.getMutedCompanies();

  const perSource: Record<string, { fetched: number; matched: number; error?: string }> = {};
  const acceptedMatches: MatchResult[] = [];
  let totalFetched = 0;

  // Fetch all scrapers concurrently with isolated error handling
  const scraperResults = await Promise.all(
    scrapers.map(async (scraper) => {
      try {
        const jobs = await scraper.fetchJobs();
        return { name: scraper.name, jobs, error: undefined };
      } catch (err) {
        return { name: scraper.name, jobs: [], error: (err as Error).message };
      }
    })
  );

  for (const res of scraperResults) {
    let matchedCount = 0;
    totalFetched += res.jobs.length;

    for (const job of res.jobs) {
      if (store.isSeen(job)) continue;

      let evaluation = evaluateJob(job, config, muted);

      // Optional Gemini second-pass check on accepted candidates
      if (evaluation.accepted && config.geminiApiKey && config.aiFilterEnabled) {
        evaluation = await refineWithGemini(evaluation, config);
      }

      if (!dryRun) {
        store.markSeen(job);
      }

      if (evaluation.accepted) {
        matchedCount += 1;
        acceptedMatches.push(evaluation);
      }
    }

    perSource[res.name] = {
      fetched: res.jobs.length,
      matched: matchedCount,
      error: res.error,
    };
  }

  // Sort best matches first
  acceptedMatches.sort((a, b) => b.score - a.score);

  let sentCount = 0;
  if (!dryRun && bot && config.telegramChatId) {
    const lettersOn = config.coverLetterEnabled && Boolean(config.geminiApiKey);
    let lettersGenerated = 0;

    for (const match of acceptedMatches) {
      const fullDescription = await fetchFullDescription(match);
      if (isExpiredJobText(fullDescription)) {
        console.log(`[runner] Skipping expired job: ${match.job.title} (${match.job.url})`);
        continue;
      }

      let coverLetter: string | undefined;
      if (lettersOn && lettersGenerated < config.maxCoverLettersPerRun) {
        try {
          coverLetter = await generateCoverLetter(match, config, fullDescription);
          lettersGenerated += 1;
          // Stay under free-tier requests-per-minute limits
          await sleep(4000);
        } catch (err) {
          console.warn(`[cover-letter] Failed for ${match.job.url}:`, (err as Error).message);
        }
      }

      try {
        await sendJobAlert(bot, config.telegramChatId, match, coverLetter);
        sentCount += 1;
        // Respect Telegram rate limits
        await sleep(350);
      } catch (err) {
        console.error(`[telegram] Failed to send alert for ${match.job.url}:`, (err as Error).message);
      }
    }
  }

  if (!dryRun) {
    store.recordRun(perSource, sentCount);
  }

  return {
    totalFetched,
    newAlerts: dryRun ? acceptedMatches.length : sentCount,
    matches: acceptedMatches,
    perSource,
  };
}
