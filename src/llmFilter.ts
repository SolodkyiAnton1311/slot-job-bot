import type { AppConfig } from "./config.js";
import { generateText } from "./gemini.js";
import type { MatchResult } from "./types.js";

interface GeminiVerdict {
  is_good_fit: boolean;
  is_social_casino: boolean;
  summary_ru: string;
}

/**
 * Optional second-pass semantic check (AI_FILTER_ENABLED=true + GEMINI_API_KEY).
 * Returns the match unchanged when disabled or on any error.
 */
export async function refineWithGemini(match: MatchResult, config: AppConfig): Promise<MatchResult> {
  if (!config.geminiApiKey || !config.aiFilterEnabled) return match;

  const system =
    "You are a technical recruiter assistant for Anton Solodkyi (5 yrs Unity/C#, social casino slots at Bagelcode, " +
    "wants real-money iGaming slots with Unity or HTML5/TypeScript/PixiJS, also open to Middle/Senior Unity roles and " +
    "social casino, target >= $3000/mo gross; locations: Poland, Lithuania, Ukraine, Estonia, Latvia, Malta, Cyprus, " +
    "Georgia, Armenia, Kazakhstan, Uzbekistan, Moldova, Azerbaijan, Kyrgyzstan, Israel, Serbia, Montenegro or Remote; " +
    "exclude Russia and Belarus). Reply ONLY with JSON: " +
    '{"is_good_fit": boolean, "is_social_casino": boolean, "summary_ru": "one short Russian sentence"}.';

  const input = [
    `Title: ${match.job.title}`,
    `Company: ${match.job.company}`,
    `Location: ${match.job.location}`,
    `Salary: ${match.job.salaryRaw || "not listed"}`,
    `Description: ${match.job.description.slice(0, 1500)}`,
  ].join("\n");

  try {
    const raw = await generateText(config, system, input, 600);
    const json = raw.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
    const verdict = JSON.parse(json) as GeminiVerdict;

    if (config.excludeSocialCasino && verdict.is_social_casino) {
      return { ...match, accepted: false, isSocialCasino: true, rejectReason: "AI: Social Casino", aiSummary: verdict.summary_ru };
    }
    if (!verdict.is_good_fit) {
      return { ...match, accepted: false, rejectReason: `AI: ${verdict.summary_ru}`, aiSummary: verdict.summary_ru };
    }
    return { ...match, aiSummary: verdict.summary_ru };
  } catch (err) {
    console.warn("[gemini] AI filter skipped:", (err as Error).message);
    return match;
  }
}
