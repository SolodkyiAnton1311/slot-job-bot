import * as cheerio from "cheerio";
import type { AppConfig } from "./config.js";
import { generateText } from "./gemini.js";
import { getCandidateProfile } from "./profile.js";
import { cleanText, fetchText } from "./scrapers/base.js";
import type { MatchResult } from "./types.js";

const SYSTEM_INSTRUCTION = `
You write concise, specific cover letters for a game developer applying to jobs.
Rules:
- Use ONLY facts from the candidate profile. Never invent employers, years, projects, metrics or skills.
- If the role needs a technology the candidate lacks commercially (e.g. PixiJS, TypeScript, Unreal, backend),
  say honestly that he is ramping up on it and bridge it with transferable experience (OOP, slot mechanics, rendering optimization).
- Tie 2–3 of the candidate's most relevant achievements to the job's actual requirements.
- For real-money iGaming / slot studios: highlight hands-on slot mechanics at Bagelcode and motivation to build real-money slots.
- 150–220 words, 3–4 short paragraphs, warm but professional, no clichés like "I am writing to express my interest".
- Write in the same language as the job posting (English, Polish or Ukrainian). If unclear, write in English.
- Start with a greeting ("Dear Hiring Team," or the localized equivalent; use the company name if known).
- End with "Best regards,\\nAnton Solodkyi" followed by email and LinkedIn on separate lines.
- Do not mention salary. Output only the letter text, no markdown, no subject line, no placeholders in brackets.
`.trim();

async function fetchLinkedInDescription(url: string): Promise<string> {
  const idMatch = url.match(/(\d{6,})\/?$/);
  if (!idMatch) return "";
  const html = await fetchText(
    `https://www.linkedin.com/jobs-guest/jobs/api/jobPosting/${idMatch[1]}`,
    { "Accept-Language": "en-US,en;q=0.9" },
    15000
  );
  const $ = cheerio.load(html);
  return cleanText($(".show-more-less-html__markup, .description__text").first().text());
}

async function fetchGenericDescription(url: string): Promise<string> {
  const html = await fetchText(url, undefined, 15000);
  const $ = cheerio.load(html);
  $("script, style, noscript, nav, header, footer, svg").remove();
  const main = $("main, article, .vacancy-section, .job-description, #job-description, .b-typo").first();
  return cleanText((main.length ? main : $("body")).text());
}

const EXPIRED_JOB_PATTERNS = [
  "this job is no longer available",
  "no longer accepting applications",
  "this position has been filled",
  "job has expired",
  "offer has expired",
  "oferta wygasła",
  "ogłoszenie wygasło",
  "oferta jest już nieaktualna",
  "вакансія в архіві",
  "вакансия в архиве",
  "вакансія неактивна",
  "вакансия неактивна",
];

export function isExpiredJobText(text: string): boolean {
  const lower = text.toLowerCase();
  return EXPIRED_JOB_PATTERNS.some((p) => lower.includes(p));
}

/** Best-effort fetch of the full job description so the letter can reference real requirements. */
export async function fetchFullDescription(match: MatchResult): Promise<string> {
  const { job } = match;
  if (job.description && job.description.length > 600) return job.description;
  try {
    const full = job.source === "linkedin"
      ? await fetchLinkedInDescription(job.url)
      : await fetchGenericDescription(job.url);
    if (full.length > (job.description?.length ?? 0)) return full;
  } catch (err) {
    console.warn(`[cover-letter] Could not fetch description for ${job.url}:`, (err as Error).message);
  }
  return job.description ?? "";
}

export async function generateCoverLetter(
  match: MatchResult,
  config: AppConfig,
  prefetchedDescription?: string
): Promise<string> {
  const { job } = match;
  const description = (prefetchedDescription ?? (await fetchFullDescription(match))).slice(0, 6000);

  const input = [
    "CANDIDATE PROFILE:",
    getCandidateProfile(),
    "",
    "JOB POSTING:",
    `Title: ${job.title}`,
    `Company: ${job.company}`,
    `Location: ${job.location || "not specified"}`,
    `Category: ${match.category ?? "igaming"}${match.isSocialCasino ? " (social casino)" : ""}`,
    `Description: ${description || "(no description available — infer from title and company)"}`,
    "",
    "Write the cover letter now.",
  ].join("\n");

  return await generateText(config, SYSTEM_INSTRUCTION, input, 2000);
}
