import http from "node:http";
import { Bot } from "grammy";
import { loadConfig } from "./config.js";
import { runCheckCycle } from "./runner.js";
import { buildScrapers } from "./scrapers/index.js";
import { StateStore } from "./store.js";
import { createTelegramBot } from "./telegram.js";

function startHealthServer(store: StateStore): http.Server {
  const port = Number(process.env.PORT || 8080);
  const server = http.createServer((req, res) => {
    if (req.url === "/" || req.url === "/health") {
      const snap = store.getSnapshot();
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          status: "ok",
          paused: snap.paused,
          lastRunAt: snap.lastRunAt ?? null,
          totalAlertsSent: snap.totalAlertsSent,
          seenCount: Object.keys(snap.seenKeys).length,
          uptimeSec: Math.round(process.uptime()),
        })
      );
      return;
    }
    res.writeHead(404);
    res.end("Not Found");
  });

  server.listen(port, "0.0.0.0", () => {
    console.log(`🩺 Healthcheck server listening on http://0.0.0.0:${port}/health`);
  });
  return server;
}

async function main(): Promise<void> {
  const args = new Set(process.argv.slice(2));
  const isOnce = args.has("--once");
  const isDryRun = args.has("--dry-run");
  const isTestScrapers = args.has("--test-scrapers");

  const config = loadConfig();
  const store = new StateStore(config.statePath);

  if (isTestScrapers) {
    console.log("🔍 Testing all enabled scrapers:", config.enabledSources.join(", "));
    const scrapers = buildScrapers(config);
    for (const scraper of scrapers) {
      const started = Date.now();
      try {
        const jobs = await scraper.fetchJobs();
        console.log(
          `✅ [${scraper.name}] fetched ${jobs.length} jobs in ${Date.now() - started}ms`
        );
        if (jobs[0]) {
          console.log(`   Sample: "${jobs[0].title}" @ ${jobs[0].company} (${jobs[0].location}) -> ${jobs[0].url}`);
        }
      } catch (err) {
        console.error(`❌ [${scraper.name}] error:`, (err as Error).message);
      }
    }
    return;
  }

  if (isDryRun) {
    console.log("🧪 Running dry-run (no Telegram messages, state not modified)...");
    const summary = await runCheckCycle({ config, store, dryRun: true });
    console.log("\n📊 Per-source summary:");
    for (const [src, st] of Object.entries(summary.perSource)) {
      console.log(`  - ${src}: fetched=${st.fetched}, matched=${st.matched}${st.error ? ` (err: ${st.error})` : ""}`);
    }
    console.log(`\n🎰 Matched ${summary.matches.length} relevant real-money slot / iGaming jobs:\n`);
    for (const m of summary.matches.slice(0, 20)) {
      console.log(
        `[${m.score}/100] ${m.job.title} @ ${m.job.company} | ${m.matchedLocations.join(", ") || m.job.location} | ${m.job.salaryRaw || "no salary"}\n   ${m.job.url}\n   Reasons: ${m.reasons.join(" • ")}`
      );
    }
    if (args.has("--letter") && summary.matches[0]) {
      if (!config.geminiApiKey) {
        console.log("\n⚠️ GEMINI_API_KEY не задан в .env — cover letter не сгенерирован.");
      } else {
        const { generateCoverLetter } = await import("./coverLetter.js");
        console.log(`\n✉️ Cover letter для: ${summary.matches[0].job.title} @ ${summary.matches[0].job.company}\n`);
        console.log(await generateCoverLetter(summary.matches[0], config));
      }
    }
    process.exit(0);
  }

  if (!config.telegramBotToken) {
    console.error("❌ TELEGRAM_BOT_TOKEN is missing! Copy .env.example to .env and fill in your bot token.");
    process.exit(1);
  }

  if (isOnce) {
    if (!config.telegramChatId) {
      console.error("❌ TELEGRAM_CHAT_ID is missing for --once mode.");
      process.exit(1);
    }
    console.log("🚀 Running one-shot check cycle...");
    const bot = new Bot(config.telegramBotToken);
    const summary = await runCheckCycle({ config, store, bot, dryRun: false });
    console.log(
      `✅ Done. Fetched ${summary.totalFetched} jobs, sent ${summary.newAlerts} new alerts.`
    );
    process.exit(0);
  }

  // 24/7 Interactive Telegram Bot + Scheduled Checker + Cloud Healthcheck
  const healthServer = startHealthServer(store);
  let isChecking = false;
  let botInstance: Bot;

  const shutdown = (signal: string) => {
    console.log(`Received ${signal}, shutting down gracefully...`);
    healthServer.close();
    botInstance?.stop();
    process.exit(0);
  };
  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));

  const executeScheduledCheck = async (manual = false) => {
    if (isChecking) {
      return { totalFetched: 0, newAlerts: 0 };
    }
    if (!manual && store.isPaused()) {
      console.log("⏸ Scheduled check skipped (bot is paused).");
      return { totalFetched: 0, newAlerts: 0 };
    }
    isChecking = true;
    try {
      console.log(`[${new Date().toISOString()}] 🔎 Running check cycle...`);
      const summary = await runCheckCycle({ config, store, bot: botInstance, dryRun: false });
      console.log(
        `[${new Date().toISOString()}] ✅ Checked ${summary.totalFetched} jobs -> sent ${summary.newAlerts} alerts.`
      );
      return { totalFetched: summary.totalFetched, newAlerts: summary.newAlerts };
    } finally {
      isChecking = false;
    }
  };

  botInstance = createTelegramBot(config, store, () => executeScheduledCheck(true));

  const intervalMs = Math.max(5, config.checkIntervalMinutes) * 60 * 1000;
  setInterval(() => {
    void executeScheduledCheck(false).catch((err) =>
      console.error("[scheduler] Check failed:", (err as Error).message)
    );
  }, intervalMs);

  console.log(
    `🤖 Slot Job Bot started! Checking every ${config.checkIntervalMinutes} min. Sources: ${config.enabledSources.join(", ")}`
  );

  // Run an initial check right after startup if chat ID is set
  if (config.telegramChatId) {
    void executeScheduledCheck(false).catch((err) =>
      console.error("[startup] Initial check failed:", (err as Error).message)
    );
  }

  await botInstance.start();
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
