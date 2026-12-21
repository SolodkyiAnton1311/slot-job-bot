import type { JobPosting } from "../types.js";

export interface JobScraper {
  readonly name: string;
  fetchJobs(): Promise<JobPosting[]>;
}

const DEFAULT_HEADERS: Record<string, string> = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,application/json;q=0.8,*/*;q=0.7",
  "Accept-Language": "en-US,en;q=0.9,pl;q=0.8,uk;q=0.7,ru;q=0.6",
};

export async function fetchWithTimeout(
  url: string,
  options: {
    timeoutMs?: number;
    headers?: Record<string, string>;
    method?: string;
    body?: string;
  } = {}
): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 15000);
  try {
    return await fetch(url, {
      method: options.method ?? "GET",
      headers: { ...DEFAULT_HEADERS, ...(options.headers ?? {}) },
      body: options.body,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }
}

export async function fetchText(
  url: string,
  headers?: Record<string, string>,
  timeoutMs = 15000
): Promise<string> {
  const res = await fetchWithTimeout(url, { headers, timeoutMs });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  return await res.text();
}

export async function fetchJson<T>(
  url: string,
  options?: {
    headers?: Record<string, string>;
    method?: string;
    body?: string;
    timeoutMs?: number;
  }
): Promise<T> {
  const res = await fetchWithTimeout(url, {
    ...options,
    headers: {
      Accept: "application/json",
      ...(options?.headers ?? {}),
    },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  return (await res.json()) as T;
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function cleanText(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}
