import {
  CURRENCY_TO_USD,
  KNOWN_REAL_MONEY_STUDIOS,
  RELOCATION_KEYWORDS,
  SANCTIONED_LOCATIONS,
  SOCIAL_CASINO_COMPANIES,
  SOCIAL_CASINO_KEYWORDS,
  TARGET_LOCATIONS,
  type AppConfig,
} from "./config.js";
import type { JobPosting, MatchResult, SalaryStatus } from "./types.js";

const DEV_TITLE_KEYWORDS = [
  "developer",
  "engineer",
  "programmer",
  "разработчик",
  "программист",
  "tech lead",
  "dev ",
  " dev",
  "frontend",
  "front-end",
  "front end",
  "game dev",
  "gamedev",
];

const UNITY_WORD_REGEX = /\bunity(?:3d)?\b/i;

const NON_DEV_TITLE_BLACKLIST = [
  "recruiter",
  "hr ",
  "human resources",
  "talent acquisition",
  "account manager",
  "affiliate",
  "marketing",
  "media buyer",
  "user acquisition",
  "sales",
  "vip manager",
  "customer support",
  "support agent",
  "copywriter",
  "content writer",
  "artist",
  "illustrator",
  "animator",
  "3d modeler",
  "modeler",
  "3d generalist",
  "2d generalist",
  "art generalist",
  "artist generalist",
  "vfx",
  "rigger",
  "rigging",
  "designer",
  "дизайнер",
  "motion",
  "ui/ux",
  "ux/ui",
  "java ",
  "sound designer",
  "audio designer",
  "game designer",
  "math designer",
  "mathematician",
  "product manager",
  "project manager",
  "delivery manager",
  "manager",
  "country director",
  "head of",
  "director",
  "crm-manager",
  "crm manager",
  "producer",
  "scrum master",
  "qa ",
  "quality assurance",
  "tester",
  "manual qa",
  "lawyer",
  "legal",
  "compliance",
  "finance",
  "accountant",
  "business development",
  "dealer",
  "presenter",
  "croupier",
  "office manager",
  "community manager",
  "motion graphics",
  "video ",
  "волонтер",
  "volunteer",
  "tutor",
  "teacher",
  "преподаватель",
  "викладач",
  "roblox",
  "minecraft",
  "seo ",
  "ppc ",
  "crm ",
  "data analyst",
  "bi analyst",
  "devops",
  "sre",
  "site reliability",
  "reliability engineer",
  "atlassian",
  "jira",
  "confluence",
  "salesforce",
  "servicenow",
  "sap ",
  "cloud engineer",
  "security engineer",
  "platform engineer",
  "infrastructure",
  "database",
  "automation engineer",
  "test engineer",
  "sdet",
  "embedded",
  "firmware",
  "solutions engineer",
  "sales engineer",
  "presales",
  "release engineer",
  "helpdesk",
  "it support",
  "systems engineer",
  "system engineer",
  "electrical",
  "mechanical",
  "civil engineer",
  "structural",
  "maintenance",
  "hardware",
  "network engineer",
  "support engineer",
  "l3 support",
  "python developer",
  "ai engineer",
  "ml engineer",
  "data engineer",
  "backend",
  "back-end",
  "full-stack",
  "fullstack",
  "php",
  "laravel",
  "symfony",
  "wordpress",
  "saas",
  "golang",
  "ruby",
  "rails",
  "solidity",
  "blockchain",
  "qml",
  "react native",
  "angular",
  "ember",
  "ios developer",
  "android developer",
];

const IGAMING_SLOT_KEYWORDS = [
  "slot",
  "slots",
  "igaming",
  "i-gaming",
  "real money",
  "real-money",
  "casino",
  "gambling",
  "rng",
  "rtp",
  "reel",
  "reels",
  "crash game",
  "instant game",
  "table game",
  "egm",
  "vlt",
  "betting",
  "слот",
  "слотов",
  "слоты",
  "казино",
  "гемблинг",
];

const STACK_KEYWORDS: Record<string, string[]> = {
  Unity: ["unity", "unity3d", "c#", "csharp", "zenject", "ugui"],
  "HTML5/TS/PixiJS": [
    "pixijs",
    "pixi.js",
    "pixi",
    "html5",
    "phaser",
    "webgl",
    "canvas",
    "spine",
    "cocos",
    "three.js",
  ],
};

// Locations that clearly indicate a non-target country if none of the target locations/remote match
const NON_TARGET_LOCATIONS = [
  "united states",
  "usa",
  "california",
  "new york",
  "las vegas",
  "nevada",
  "texas",
  "canada",
  "toronto",
  "vancouver",
  "australia",
  "sydney",
  "melbourne",
  "india",
  "bengaluru",
  "bangalore",
  "hyderabad",
  "philippines",
  "manila",
  "brazil",
  "mexico",
  "argentina",
  "japan",
  "tokyo",
  "korea",
  "seoul",
  "singapore",
  "china",
  "south africa",
  "nigeria",
  "united kingdom",
  "london",
  "gibraltar",
  "spain",
  "madrid",
  "barcelona",
  "germany",
  "berlin",
  "sweden",
  "stockholm",
  "bulgaria",
  "sofia",
  "romania",
  "bucharest",
  "portugal",
  "france",
  "greece",
  "austria",
  "belgium",
  "italy",
  "turin",
  "milan",
  "rome",
  "paris",
  "munich",
  "amsterdam",
  "dublin",
  "netherlands",
];

export interface ParsedSalary {
  minUsd?: number;
  maxUsd?: number;
}

/**
 * Extracts approximate monthly USD gross salary from a raw salary string or description snippet.
 */
export function parseMonthlySalaryUsd(text: string): ParsedSalary {
  if (!text) return {};

  const normalized = text
    .replace(/\u00a0/g, " ")
    .replace(/,/g, "")
    .replace(/(\d)\s+(?=\d{3}\b)/g, "$1");
  const lower = normalized.toLowerCase();
  const isAnnual =
    /(\/\s*y(?:ea)?r|per\s+year|annual|annually|p\.a\.|yearly)/i.test(lower);
  const isHourly = /(\/\s*h(?:ou)?r|per\s+hour|hourly)/i.test(lower);

  // Match patterns like "$3500 - $5000", "4k-6k EUR", "15000 - 22000 PLN", "€45000 - €60000"
  const patterns = [
    /(?<cur>[$€£₴]|usd|eur|gbp|pln|zł|zl|uah)\s*(?<n1>\d+(?:\.\d+)?)\s*(?<k1>k)?\s*(?:(?:-|–|—|to|до)\s*(?:[$€£₴]|usd|eur|gbp|pln|zł|zl|uah)?\s*(?<n2>\d+(?:\.\d+)?)\s*(?<k2>k)?)?/i,
    /(?<n1>\d+(?:\.\d+)?)\s*(?<k1>k)?\s*(?:(?:-|–|—|to|до)\s*(?<n2>\d+(?:\.\d+)?)\s*(?<k2>k)?)?\s*(?<cur>[$€£₴]|usd|eur|gbp|pln|zł|zl|uah)/i,
  ];

  for (const regex of patterns) {
    const m = normalized.match(regex);
    if (!m || !m.groups) continue;

    const curKey = m.groups.cur.toLowerCase();
    const fx = CURRENCY_TO_USD[curKey];
    if (!fx) continue;

    let n1 = parseFloat(m.groups.n1);
    if (m.groups.k1) n1 *= 1000;
    let n2 = m.groups.n2 ? parseFloat(m.groups.n2) : n1;
    if (m.groups.k2) n2 *= 1000;

    // Handle "4 - 6k USD" where only the second number has 'k'
    if (!m.groups.k1 && m.groups.k2 && n1 < 100) {
      n1 *= 1000;
    }

    if (!Number.isFinite(n1) || n1 <= 0) continue;

    let usd1 = n1 * fx;
    let usd2 = n2 * fx;

    if (isHourly) {
      usd1 *= 168;
      usd2 *= 168;
    } else if (isAnnual || usd1 > 20000) {
      // Auto-detect annual salary (> $20k/mo is almost certainly annual)
      usd1 /= 12;
      usd2 /= 12;
    }

    // Sanity bounds ($500..$25000/mo)
    if (usd2 < 500 || usd1 > 25000) continue;

    return {
      minUsd: Math.round(Math.min(usd1, usd2)),
      maxUsd: Math.round(Math.max(usd1, usd2)),
    };
  }

  return {};
}

function includesAny(haystack: string, needles: string[]): boolean {
  return needles.some((n) => haystack.includes(n));
}

function isDeveloperTitle(titleLower: string): boolean {
  const hasExplicitDev = DEV_TITLE_KEYWORDS.some((kw) => titleLower.includes(kw));
  const hasNonDev = NON_DEV_TITLE_BLACKLIST.some((kw) => titleLower.includes(kw));

  if (hasNonDev) {
    return false;
  }
  return hasExplicitDev;
}

export function evaluateJob(job: JobPosting, config: AppConfig, mutedCompanies: string[] = []): MatchResult {
  const titleLower = job.title.toLowerCase();
  const companyLower = job.company.toLowerCase();
  const locationLower = job.location.toLowerCase();
  const fullText = `${job.title} ${job.company} ${job.location} ${job.description} ${job.tags.join(" ")}`.toLowerCase();
  // Text without company name so employers like "Unity Group", "Mobilunity", "DK UNITY SIA"
  // don't falsely trigger Unity Engine stack matching.
  const roleTextWithoutCompany = `${job.title} ${job.description} ${job.tags.join(" ")}`.toLowerCase();

  // 1. Check muted companies
  if (mutedCompanies.some((m) => m && companyLower.includes(m.toLowerCase()))) {
    return {
      job,
      score: 0,
      accepted: false,
      reasons: [],
      rejectReason: "Компания в чёрном списке",
      matchedLocations: [],
      matchedStack: [],
      isKnownIgamingStudio: false,
      isSocialCasino: false,
      salaryStatus: "undisclosed",
    };
  }

  // 2. Reject clearly non-developer roles
  if (!isDeveloperTitle(titleLower)) {
    return {
      job,
      score: 0,
      accepted: false,
      reasons: [],
      rejectReason: "Не инженерная / не developer роль",
      matchedLocations: [],
      matchedStack: [],
      isKnownIgamingStudio: false,
      isSocialCasino: false,
      salaryStatus: "undisclosed",
    };
  }

  // 3. Detect Social Casino
  const isSocialCompany = includesAny(companyLower, SOCIAL_CASINO_COMPANIES);
  const isSocialText = includesAny(fullText, SOCIAL_CASINO_KEYWORDS);
  const isSocialCasino = isSocialCompany || isSocialText;

  if (config.excludeSocialCasino && isSocialCasino) {
    return {
      job,
      score: 0,
      accepted: false,
      reasons: [],
      rejectReason: isSocialCompany
        ? `Social Casino студия (${job.company})`
        : "Упоминается Social Casino / Sweepstakes",
      matchedLocations: [],
      matchedStack: [],
      isKnownIgamingStudio: false,
      isSocialCasino: true,
      salaryStatus: "undisclosed",
    };
  }

  // 4. Check slot / iGaming / social casino OR gaming studio OR general Unity GameDev signal
  const isKnownIgamingStudio = includesAny(companyLower, KNOWN_REAL_MONEY_STUDIOS);
  const isGamingCompany = /\b(gaming|games|gambling|betting|casino)\b/i.test(companyLower);
  const hasSlotKeywords = includesAny(fullText, IGAMING_SLOT_KEYWORDS);
  const hasUnityInTitle = UNITY_WORD_REGEX.test(titleLower);
  const hasUnityInText = UNITY_WORD_REGEX.test(roleTextWithoutCompany);
  const isUnityTitle =
    hasUnityInTitle ||
    (hasUnityInText &&
      (titleLower.includes("game developer") ||
        titleLower.includes("client developer") ||
        titleLower.includes("c#")));
  const isGeneralUnity =
    config.includeGeneralUnity &&
    !isKnownIgamingStudio &&
    !isGamingCompany &&
    !hasSlotKeywords &&
    !isSocialCasino &&
    isUnityTitle;

  const isGeneralHtml5Game =
    !isKnownIgamingStudio &&
    !isGamingCompany &&
    !hasSlotKeywords &&
    !isSocialCasino &&
    !isGeneralUnity &&
    (/\b(pixi|pixijs|pixi\.js|phaser|cocos)\b/i.test(titleLower) ||
      (/\b(html5|webgl|canvas)\b/i.test(titleLower) && /\b(game|games|gamedev|gameplay)\b/i.test(roleTextWithoutCompany)));

  if (
    !isKnownIgamingStudio &&
    !isGamingCompany &&
    !hasSlotKeywords &&
    !isSocialCasino &&
    !isGeneralUnity &&
    !isGeneralHtml5Game
  ) {
    return {
      job,
      score: 0,
      accepted: false,
      reasons: [],
      rejectReason: "Нет признаков слотов / iGaming или Unity-разработки",
      matchedLocations: [],
      matchedStack: [],
      isKnownIgamingStudio: false,
      isSocialCasino: false,
      salaryStatus: "undisclosed",
    };
  }

  // 4b. Compute stack early and ensure that even inside known iGaming studios,
  // generic/infra/corporate engineers (e.g., Atlassian/Cloud/Security/Platform Engineer) are rejected
  // unless they match target game/slot/client/frontend stack or title keywords.
  const matchedStack: string[] = [];
  for (const [stackName, keywords] of Object.entries(STACK_KEYWORDS)) {
    if (stackName === "Unity") {
      if (
        UNITY_WORD_REGEX.test(roleTextWithoutCompany) ||
        includesAny(roleTextWithoutCompany, ["c#", "csharp", "zenject", "ugui"])
      ) {
        matchedStack.push(stackName);
      }
      continue;
    }
    if (includesAny(roleTextWithoutCompany, keywords)) {
      matchedStack.push(stackName);
    }
  }

  const TARGET_ROLE_TITLE_HINTS = [
    "game",
    "slot",
    "slots",
    "gameplay",
    "reel",
    "client",
    "frontend",
    "front-end",
    "front end",
    "typescript",
    "javascript",
    "html5",
    "pixi",
    "c#",
    "слот",
    "игр",
    "ігр",
  ];
  const hasRelevantTitleHint =
    UNITY_WORD_REGEX.test(titleLower) || includesAny(titleLower, TARGET_ROLE_TITLE_HINTS);

  if (matchedStack.length === 0 && !hasRelevantTitleHint) {
    return {
      job,
      score: 0,
      accepted: false,
      reasons: [],
      rejectReason: `Не игровая/клиентская роль (${job.title})`,
      matchedLocations: [],
      matchedStack: [],
      isKnownIgamingStudio,
      isSocialCasino,
      salaryStatus: "undisclosed",
    };
  }

  // 5. Location matching (EU target countries + Russian-speaking non-SWIFT-sanctioned + Remote)
  const matchedLocations: string[] = [];
  const locSearchSpace = `${locationLower} ${fullText.slice(0, 500)}`;

  for (const [country, aliases] of Object.entries(TARGET_LOCATIONS)) {
    if (country === "Remote" && job.isRemote) {
      matchedLocations.push("Remote");
      continue;
    }
    if (includesAny(locSearchSpace, aliases)) {
      matchedLocations.push(country);
    }
  }

  const nonRemoteMatches = matchedLocations.filter((l) => l !== "Remote");

  // Reject Ukraine-only / Ukraine-onsite roles (candidate is based in Warsaw, Poland)
  const ukraineOnlyPatterns = [
    "only ukraine",
    "ukraine only",
    "only from ukraine",
    "only in ukraine",
    "тільки україна",
    "лише україна",
    "тільки в україні",
    "лише в україні",
    "тільки з україни",
    "только украина",
    "только из украины",
    "только в украине",
    "кандидатів в україні",
    "кандидатов в украине",
    "перебування в україні",
    "нахождение в украине",
  ];
  const hasOtherCountry = nonRemoteMatches.some((l) => l !== "Ukraine");
  const isExplicitUkraineOnly = includesAny(fullText, ukraineOnlyPatterns) && !hasOtherCountry;
  const isUkraineOnsiteOnly =
    nonRemoteMatches.length === 1 &&
    nonRemoteMatches[0] === "Ukraine" &&
    !job.isRemote &&
    !includesAny(fullText, RELOCATION_KEYWORDS);

  if (isExplicitUkraineOnly || isUkraineOnsiteOnly) {
    return {
      job,
      score: 0,
      accepted: false,
      reasons: [],
      rejectReason: "Только Украина / офис в Украине (нужен Remote из ЕС или другая страна)",
      matchedLocations: [],
      matchedStack: [],
      isKnownIgamingStudio,
      isSocialCasino: false,
      salaryStatus: "undisclosed",
    };
  }

  // Reject jobs located in SWIFT-sanctioned countries (Russia, Belarus) unless another target country is explicitly listed
  if (locationLower && includesAny(locationLower, SANCTIONED_LOCATIONS) && nonRemoteMatches.length === 0) {
    return {
      job,
      score: 0,
      accepted: false,
      reasons: [],
      rejectReason: `Локация под санкциями SWIFT (${job.location})`,
      matchedLocations: [],
      matchedStack: [],
      isKnownIgamingStudio,
      isSocialCasino: false,
      salaryStatus: "undisclosed",
    };
  }

  const hasRelocation = job.hasRelocation || includesAny(fullText, RELOCATION_KEYWORDS);

  // If location is explicitly a non-target country and NOT remote and NOT matching any target country
  if (matchedLocations.length === 0 && locationLower && includesAny(locationLower, NON_TARGET_LOCATIONS)) {
    return {
      job,
      score: 0,
      accepted: false,
      reasons: [],
      rejectReason: `Локация не подходит (${job.location})`,
      matchedLocations: [],
      matchedStack: [],
      isKnownIgamingStudio,
      isSocialCasino: false,
      salaryStatus: "undisclosed",
    };
  }

  // 6. Salary parsing & threshold check ($3,500 gross default)
  let minUsd = job.salaryMinUsd;
  let maxUsd = job.salaryMaxUsd;

  if (!minUsd && !maxUsd) {
    const parsed = parseMonthlySalaryUsd(job.salaryRaw || job.description);
    minUsd = parsed.minUsd;
    maxUsd = parsed.maxUsd;
    if (minUsd) job.salaryMinUsd = minUsd;
    if (maxUsd) job.salaryMaxUsd = maxUsd;
  }

  let salaryStatus: SalaryStatus = "undisclosed";
  const threshold = Math.round(config.minSalaryUsdGross * config.salaryTolerance);

  if (maxUsd || minUsd) {
    const effectiveMax = maxUsd ?? minUsd ?? 0;
    if (effectiveMax < threshold) {
      return {
        job,
        score: 0,
        accepted: false,
        reasons: [],
        rejectReason: `ЗП ниже порога (~$${effectiveMax}/мес < $${threshold})`,
        matchedLocations,
        matchedStack: [],
        isKnownIgamingStudio,
        isSocialCasino: false,
        salaryStatus: "below",
      };
    }
    salaryStatus = "ok";
  } else if (!config.includeUndisclosedSalary) {
    return {
      job,
      score: 0,
      accepted: false,
      reasons: [],
      rejectReason: "ЗП не указана (отключено в настройках)",
      matchedLocations,
      matchedStack: [],
      isKnownIgamingStudio,
      isSocialCasino: false,
      salaryStatus: "undisclosed",
    };
  }

  // 7. Compute relevance score (0..100)
  let score = 0;
  const reasons: string[] = [];

  if (isKnownIgamingStudio) {
    score += 35;
    reasons.push(`Топовая iGaming студия (${job.company})`);
  } else if (isSocialCasino) {
    score += 25;
    reasons.push("Social Casino");
  } else if (isGamingCompany) {
    score += 25;
    reasons.push(`Gaming студия (${job.company})`);
  }

  if (titleLower.includes("slot") || titleLower.includes("слот")) {
    score += 30;
    reasons.push("Прямое совпадение по слотам в заголовке");
  } else if (hasSlotKeywords) {
    score += 20;
    reasons.push("iGaming / казино-домен");
  } else if (isGeneralUnity) {
    score += titleLower.includes("unity") ? 25 : 15;
    reasons.push("Unity GameDev");
  } else if (isGeneralHtml5Game) {
    score += 25;
    reasons.push("HTML5 / PixiJS GameDev");
  }

  // Stack match (Unity/C# or HTML5/TS/PixiJS) — computed in step 4b
  if (matchedStack.length > 0) {
    score += 25;
    reasons.push(`Стек: ${matchedStack.join(" + ")}`);
  } else if (hasRelevantTitleHint) {
    score += 15;
    reasons.push("Релевантная игровая / клиентская роль");
  }

  // Location & Relocation bonus
  if (matchedLocations.length > 0) {
    score += 15;
    reasons.push(`Локация: ${matchedLocations.join(", ")}`);
  } else {
    score += 5; // Location unspecified, may still be EU remote
  }

  if (hasRelocation) {
    score += 5;
    reasons.push("Есть релокация");
  }

  if (salaryStatus === "ok") {
    score += 10;
    reasons.push(`ЗП подходит (~$${minUsd ?? maxUsd}–$${maxUsd ?? minUsd}/мес)`);
  }

  // Slight penalty only for Intern/Trainee; Junior roles are allowed
  if (/\b(intern|trainee|стажер|стажёр)\b/i.test(titleLower)) {
    score -= 20;
    reasons.push("Уровень Intern/Trainee (понижен приоритет)");
  } else if (/\bjunior\b/i.test(titleLower)) {
    reasons.push("Уровень Junior");
  }

  const finalScore = Math.max(0, Math.min(100, score));
  const accepted = finalScore >= config.minMatchScore;
  const category = isGeneralUnity
    ? "unity"
    : isSocialCasino
      ? "social_casino"
      : "igaming";

  return {
    job,
    score: finalScore,
    accepted,
    category,
    reasons,
    rejectReason: accepted ? undefined : `Скор ${finalScore} < ${config.minMatchScore}`,
    matchedLocations,
    matchedStack,
    isKnownIgamingStudio,
    isSocialCasino,
    salaryStatus,
  };
}
