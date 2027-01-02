import assert from "node:assert/strict";
import test from "node:test";
import type { AppConfig } from "../src/config.js";
import { evaluateJob, parseMonthlySalaryUsd } from "../src/matcher.js";
import type { JobPosting } from "../src/types.js";

const baseConfig: AppConfig = {
  telegramBotToken: "",
  telegramChatId: "",
  checkIntervalMinutes: 20,
  minMatchScore: 55,
  excludeSocialCasino: true,
  includeGeneralUnity: true,
  minSalaryUsdGross: 3000,
  salaryTolerance: 0.9,
  includeUndisclosedSalary: true,
  enabledSources: ["linkedin"],
  customRssFeeds: [],
  geminiApiKey: "",
  geminiModel: "gemini-2.0-flash",
  statePath: "data/test-state.json",
};

function makeJob(overrides: Partial<JobPosting>): JobPosting {
  return {
    source: "linkedin",
    externalId: "1",
    title: "Slot Game Developer (Unity / HTML5)",
    company: "Relax Gaming",
    url: "https://example.com/job/1",
    location: "Malta (Relocation provided)",
    description: "Build real-money slot games with reels, RTP math integration, TypeScript or Unity.",
    salaryRaw: "4500-5500 EUR",
    isRemote: false,
    hasRelocation: true,
    tags: ["slots", "igaming"],
    scrapedAt: new Date().toISOString(),
    ...overrides,
  };
}

test("accepts real-money slot developer in Malta with relocation", () => {
  const res = evaluateJob(makeJob({}), baseConfig);
  assert.equal(res.accepted, true);
  assert.ok(res.score >= 80, `Expected high score, got ${res.score}`);
  assert.equal(res.isKnownIgamingStudio, true);
  assert.ok(res.matchedLocations.includes("Malta"));
  assert.equal(res.salaryStatus, "ok");
});

test("accepts social casino studios by default with tag, rejects only if excludeSocialCasino=true", () => {
  const socialJob = makeJob({
    company: "Playtika",
    title: "Senior Unity Slot Developer",
    location: "Warsaw, Poland",
    description: "Work on social casino slot games.",
  });

  const allowed = evaluateJob(socialJob, { ...baseConfig, excludeSocialCasino: false });
  assert.equal(allowed.accepted, true);
  assert.equal(allowed.isSocialCasino, true);

  const blocked = evaluateJob(socialJob, { ...baseConfig, excludeSocialCasino: true });
  assert.equal(blocked.accepted, false);
  assert.equal(blocked.isSocialCasino, true);
});

test("accepts general Middle/Senior Unity job when includeGeneralUnity=true, rejects non-Unity non-slot job", () => {
  const unityJob = makeJob({
    company: "Indie Studio",
    title: "Senior Unity Developer",
    location: "Warsaw, Poland",
    description: "Build mobile games in Unity and C#.",
    tags: ["unity"],
  });

  const allowed = evaluateJob(unityJob, { ...baseConfig, includeGeneralUnity: true });
  assert.equal(allowed.accepted, true);
  assert.equal(allowed.category, "unity");

  const blockedWhenOff = evaluateJob(unityJob, { ...baseConfig, includeGeneralUnity: false });
  assert.equal(blockedWhenOff.accepted, false);

  const unrelated = evaluateJob(
    makeJob({
      company: "Bank Corp",
      title: "Senior Java Developer",
      location: "Warsaw, Poland",
      description: "Enterprise Spring Boot microservices.",
      tags: ["java"],
    }),
    baseConfig
  );
  assert.equal(unrelated.accepted, false);

  const communityMgr = evaluateJob(
    makeJob({
      company: "Awaken Realms",
      title: "Community Manager",
      location: "Wroclaw, Poland",
      description: "Manage player community.",
      tags: [],
    }),
    baseConfig
  );
  assert.equal(communityMgr.accepted, false);
});

test("accepts Front-End Developer at Gaming / iGaming studios on Malta even without card description", () => {
  const openbox = evaluateJob(
    makeJob({
      company: "Openbox Gaming",
      title: "Front-End Developer",
      location: "Malta",
      description: "",
      salaryRaw: "",
      tags: [],
    }),
    baseConfig
  );
  assert.equal(openbox.accepted, true);
  assert.ok(openbox.score >= 55);

  const newGamingStudio = evaluateJob(
    makeJob({
      company: "Nova Star Gaming Ltd",
      title: "Front-End Developer",
      location: "Limassol, Cyprus",
      description: "",
      salaryRaw: "",
      tags: [],
    }),
    baseConfig
  );
  assert.equal(newGamingStudio.accepted, true);

  const html5GameDev = evaluateJob(
    makeJob({
      company: "Djinni Company",
      title: "HTML5 Game Developer",
      location: "Remote, EU",
      description: "Build browser games with TypeScript and Canvas.",
      isRemote: true,
      salaryRaw: "",
      tags: ["djinni"],
    }),
    baseConfig
  );
  assert.equal(html5GameDev.accepted, true);

  const unityGeneralist = evaluateJob(
    makeJob({
      company: "Gdemy Sp. z o.o.",
      title: "Unity Developer / Generalist",
      location: "Zdalnie lub Warszawa",
      description: "Unity C# game development.",
      isRemote: true,
      salaryRaw: "",
      tags: ["gamedev", "poland"],
    }),
    baseConfig
  );
  assert.equal(unityGeneralist.accepted, true);
});

test("rejects non-game corporate/infra engineering roles even inside top iGaming studios", () => {
  const atlassian = evaluateJob(
    makeJob({
      company: "SPRIBE OÜ",
      title: "Atlassian Engineer",
      location: "Remote",
      description: "Administer Jira and Confluence workflows for teams.",
      tags: ["atlassian", "jira"],
    }),
    baseConfig
  );
  assert.equal(atlassian.accepted, false);

  const randomInfra = evaluateJob(
    makeJob({
      company: "Evolution",
      title: "Observability & Telemetry Engineer",
      location: "Riga, Latvia",
      description: "Maintain Prometheus, Grafana, and Kubernetes logging.",
      tags: ["monitoring"],
    }),
    baseConfig
  );
  assert.equal(randomInfra.accepted, false);

  const motionUnity = evaluateJob(
    makeJob({
      company: "Game Studio",
      title: "Motion Designer (Unity)",
      location: "Remote",
      description: "Create motion graphics and UI animations in Unity and After Effects.",
      tags: ["unity"],
    }),
    baseConfig
  );
  assert.equal(motionUnity.accepted, false);

  const unityInCompanyName = evaluateJob(
    makeJob({
      company: "Unity Group",
      title: "Frontend Developer",
      location: "Warsaw, Poland",
      description: "Build React e-commerce websites.",
      tags: ["react"],
    }),
    baseConfig
  );
  assert.equal(unityInCompanyName.accepted, false);
});

test("rejects non-developer iGaming roles (e.g., Game Designer / QA)", () => {
  const res = evaluateJob(
    makeJob({
      company: "Pragmatic Play",
      title: "Slot Game Designer",
      location: "Limassol, Cyprus",
    }),
    baseConfig
  );
  assert.equal(res.accepted, false);
});

test("rejects job with salary clearly below $3500 gross threshold", () => {
  const res = evaluateJob(
    makeJob({
      salaryRaw: "2000-2500 USD",
    }),
    baseConfig
  );
  assert.equal(res.accepted, false);
  assert.equal(res.salaryStatus, "below");
});

test("rejects non-target onsite location (e.g., Las Vegas, USA)", () => {
  const res = evaluateJob(
    makeJob({
      location: "Las Vegas, Nevada, United States",
      isRemote: false,
      hasRelocation: false,
    }),
    baseConfig
  );
  assert.equal(res.accepted, false);
});

test("accepts Russian-speaking non-SWIFT-sanctioned countries (Georgia, Armenia, Kazakhstan, Serbia)", () => {
  const ge = evaluateJob(
    makeJob({
      company: "SmartSoft Gaming",
      location: "Tbilisi, Georgia",
      isRemote: false,
    }),
    baseConfig
  );
  assert.equal(ge.accepted, true);
  assert.ok(ge.matchedLocations.includes("Georgia"));

  const am = evaluateJob(
    makeJob({
      company: "Digitain",
      location: "Yerevan, Armenia",
      isRemote: false,
    }),
    baseConfig
  );
  assert.equal(am.accepted, true);
  assert.ok(am.matchedLocations.includes("Armenia"));
});

test("rejects Ukraine-only and Ukraine onsite jobs without remote/EU, allows Remote", () => {
  const uaOnly = evaluateJob(
    makeJob({
      company: "UA Studio",
      location: "Ukraine",
      description: "Unity Slot Developer. Розглядаємо кандидатів тільки в Україні.",
      isRemote: true,
    }),
    baseConfig
  );
  assert.equal(uaOnly.accepted, false);

  const kyivOnsite = evaluateJob(
    makeJob({
      company: "UA Studio",
      location: "Kyiv, Ukraine",
      description: "Unity Slot Developer in Kyiv office.",
      isRemote: false,
      hasRelocation: false,
    }),
    baseConfig
  );
  assert.equal(kyivOnsite.accepted, false);

  const uaRemote = evaluateJob(
    makeJob({
      company: "Evoplay",
      location: "Remote (Ukraine / EU)",
      description: "Remote Unity Slot Developer, work from EU or Poland.",
      isRemote: true,
    }),
    baseConfig
  );
  assert.equal(uaRemote.accepted, true);
});

test("rejects SWIFT-sanctioned countries (Russia, Belarus) even for slot roles", () => {
  const ru = evaluateJob(
    makeJob({
      company: "Slot Studio",
      location: "Moscow, Russia",
      isRemote: true,
    }),
    baseConfig
  );
  assert.equal(ru.accepted, false);

  const by = evaluateJob(
    makeJob({
      company: "Slot Studio",
      location: "Minsk, Belarus",
      isRemote: false,
    }),
    baseConfig
  );
  assert.equal(by.accepted, false);
});

test("parses PLN, EUR annual, and USD k-shorthand salaries", () => {
  const pln = parseMonthlySalaryUsd("16 000 - 20 000 PLN");
  assert.equal(pln.minUsd, 4000);
  assert.equal(pln.maxUsd, 5000);

  const annualEur = parseMonthlySalaryUsd("€48,000 - €60,000 / year");
  assert.equal(annualEur.minUsd, 4320);
  assert.equal(annualEur.maxUsd, 5400);

  const usdK = parseMonthlySalaryUsd("$4k - $5.5k");
  assert.equal(usdK.minUsd, 4000);
  assert.equal(usdK.maxUsd, 5500);
});
