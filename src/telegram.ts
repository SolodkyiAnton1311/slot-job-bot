import { Bot, InlineKeyboard } from "grammy";
import type { AppConfig } from "./config.js";
import type { StateStore } from "./store.js";
import type { MatchResult } from "./types.js";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function formatAlertHtml(match: MatchResult): string {
  const { job } = match;
  const fire =
    match.category === "unity"
      ? "🎮"
      : match.score >= 85
        ? "🔥🔥"
        : match.score >= 70
          ? "🔥"
          : "🎰";
  const studioBadge = match.isKnownIgamingStudio
    ? " 🏆 <b>Топ iGaming студия</b>"
    : match.isSocialCasino
      ? " 🎲 <b>Social Casino</b>"
      : match.category === "unity"
        ? " 🎮 <b>Unity GameDev</b>"
        : " 🎰 <b>Slots / iGaming</b>";

  let salaryLine = "💰 ЗП: <i>не указана</i>";
  if (job.salaryRaw) {
    const usdHint =
      job.salaryMinUsd || job.salaryMaxUsd
        ? ` (~$${job.salaryMinUsd ?? job.salaryMaxUsd}–$${job.salaryMaxUsd ?? job.salaryMinUsd}/мес)`
        : "";
    salaryLine = `💰 ЗП: <b>${escapeHtml(job.salaryRaw)}</b>${usdHint}`;
  } else if (job.salaryMinUsd || job.salaryMaxUsd) {
    salaryLine = `💰 ЗП: <b>~$${job.salaryMinUsd ?? job.salaryMaxUsd}–$${job.salaryMaxUsd ?? job.salaryMinUsd}/мес</b>`;
  }

  const locParts =
    match.matchedLocations.length > 0
      ? match.matchedLocations.join(", ")
      : job.location || "Не указана";
  const relocBadge = job.hasRelocation ? " ✈️ <b>Релокация</b>" : "";
  const stackLine =
    match.matchedStack.length > 0 ? `\n🛠 Стек: <b>${escapeHtml(match.matchedStack.join(" / "))}</b>` : "";
  const reasonsLine =
    match.reasons.length > 0
      ? `\n✅ <i>${escapeHtml(match.reasons.slice(0, 4).join(" • "))}</i>`
      : "";
  const aiLine = match.aiSummary ? `\n🤖 <b>AI:</b> ${escapeHtml(match.aiSummary)}` : "";

  return [
    `${fire} <b>${escapeHtml(job.title)}</b> (${match.score}/100)`,
    `🏢 ${escapeHtml(job.company)}${studioBadge}`,
    `📍 ${escapeHtml(locParts)}${relocBadge}`,
    salaryLine + stackLine + reasonsLine + aiLine,
    `\n🌐 Источник: <code>${escapeHtml(job.source)}</code>`,
    `🔗 <a href="${escapeHtml(job.url)}">Открыть вакансию</a>`,
  ].join("\n");
}

// Ephemeral in-memory map for callback buttons (Telegram limits callback_data to 64 bytes)
const recentAlerts = new Map<string, MatchResult>();

function makeShortId(): string {
  return Math.random().toString(36).slice(2, 10);
}

export async function sendJobAlert(
  bot: Bot,
  chatId: string,
  match: MatchResult,
  coverLetter?: string
): Promise<void> {
  const shortId = makeShortId();
  recentAlerts.set(shortId, match);
  if (recentAlerts.size > 300) {
    const oldestKey = recentAlerts.keys().next().value;
    if (oldestKey) recentAlerts.delete(oldestKey);
  }

  const keyboard = new InlineKeyboard()
    .url("🔗 Откликнуться", match.job.url)
    .row()
    .text("⭐ Сохранить", `save:${shortId}`)
    .text("🚫 Скрыть компанию", `mute:${shortId}`);

  await bot.api.sendMessage(chatId, formatAlertHtml(match), {
    parse_mode: "HTML",
    link_preview_options: { is_disabled: true },
    reply_markup: keyboard,
  });

  if (coverLetter) {
    await sendCoverLetter(bot, chatId, coverLetter);
  }
}

/** Sends the cover letter as a <pre> block (Telegram shows a one-tap Copy button). */
export async function sendCoverLetter(bot: Bot, chatId: string, letter: string): Promise<void> {
  const header = "✉️ <b>Cover letter</b> (нажми, чтобы скопировать):\n";
  const maxBody = 4096 - header.length - 20;
  const body = escapeHtml(letter.trim()).slice(0, maxBody);
  await bot.api.sendMessage(chatId, `${header}<pre>${body}</pre>`, {
    parse_mode: "HTML",
    link_preview_options: { is_disabled: true },
  });
}

export function createTelegramBot(
  config: AppConfig,
  store: StateStore,
  onManualCheck: () => Promise<{ totalFetched: number; newAlerts: number }>
): Bot {
  const bot = new Bot(config.telegramBotToken);

  bot.command("start", async (ctx) => {
    const chatId = ctx.chat.id;
    await ctx.reply(
      [
        "🎰 <b>Slot Job Alert Bot активен!</b>",
        "",
        `Твой Chat ID: <code>${chatId}</code>`,
        "Я мониторю вакансии для разработчика <b>реальных слотов / iGaming</b> (Unity &amp; HTML5/TypeScript/PixiJS), отсеиваю Social Casino и фильтрую по ЗП от $" +
          config.minSalaryUsdGross +
          " gross.",
        "",
        "<b>Команды:</b>",
        "/check — проверить все сайты прямо сейчас",
        "/status — статистика последнего запуска",
        "/filters — текущие фильтры и локации",
        "/saved — сохранённые вакансии",
        "/muted — скрытые компании",
        "/unmute &lt;компания&gt; — убрать компанию из чёрного списка",
        "/pause / /resume — пауза / возобновление алертов",
      ].join("\n"),
      { parse_mode: "HTML" }
    );
  });

  bot.command("check", async (ctx) => {
    await ctx.reply("🔎 Запускаю проверку всех источников...");
    try {
      const res = await onManualCheck();
      await ctx.reply(
        `✅ Проверка завершена.\nПросканировано: <b>${res.totalFetched}</b> вакансий\nНовых подходящих: <b>${res.newAlerts}</b>`,
        { parse_mode: "HTML" }
      );
    } catch (err) {
      await ctx.reply(`❌ Ошибка при проверке: ${escapeHtml((err as Error).message)}`, {
        parse_mode: "HTML",
      });
    }
  });

  bot.command("status", async (ctx) => {
    const snap = store.getSnapshot();
    const lines = [
      `📊 <b>Статус бота</b>: ${snap.paused ? "⏸ На паузе" : "🟢 Активен"}`,
      `🕒 Последняя проверка: ${snap.lastRunAt ? new Date(snap.lastRunAt).toLocaleString("ru-RU") : "ещё не запускалась"}`,
      `📨 Всего отправлено алертов: <b>${snap.totalAlertsSent}</b>`,
      `🗂 В базе просмотренных: <b>${Object.keys(snap.seenKeys).length}</b>`,
      `🚫 Скрытых компаний: <b>${snap.mutedCompanies.length}</b>`,
    ];

    if (snap.lastRunStats) {
      lines.push("", "<b>Последний прогон по сайтам:</b>");
      for (const [src, st] of Object.entries(snap.lastRunStats)) {
        const errText = st.error ? ` (⚠️ ${escapeHtml(st.error.slice(0, 45))})` : "";
        lines.push(`• <code>${escapeHtml(src)}</code>: найдено ${st.fetched}, подошло ${st.matched}${errText}`);
      }
    }

    await ctx.reply(lines.join("\n"), { parse_mode: "HTML" });
  });

  bot.command("filters", async (ctx) => {
    await ctx.reply(
      [
        "⚙️ <b>Текущие фильтры профиля:</b>",
        `• Ниша: <b>Real-Money Slots / iGaming</b>`,
        `• Social Casino: <b>${config.excludeSocialCasino ? "Исключены 🚫" : "Включены"}</b>`,
        `• Стек: <b>Unity / C#</b> + <b>HTML5 / TypeScript / PixiJS</b>`,
        `• ЗП: <b>от $${config.minSalaryUsdGross} gross/мес</b> (допуск ${Math.round(config.salaryTolerance * 100)}%, без ЗП: ${config.includeUndisclosedSalary ? "да" : "нет"})`,
        `• Локации: <b>Польша, Литва, Украина, Эстония, Латвия, Мальта, Кипр (с релокацией), Грузия, Армения, Казахстан, Узбекистан, Молдова, Азербайджан, Кыргызстан, Израиль, Сербия, Черногория + Remote</b> (РФ и Беларусь исключены 🚫)`,
        `• Мин. скор: <b>${config.minMatchScore}/100</b>`,
        `• Источники: <code>${escapeHtml(config.enabledSources.join(", "))}</code>`,
        `• AI-фильтр Gemini: <b>${config.geminiApiKey ? "Включён 🤖" : "Выключен"}</b>`,
      ].join("\n"),
      { parse_mode: "HTML" }
    );
  });

  bot.command("saved", async (ctx) => {
    const saved = store.getSavedJobs();
    if (saved.length === 0) {
      await ctx.reply("⭐ Сохранённых вакансий пока нет. Нажми «⭐ Сохранить» под любым алертом.");
      return;
    }
    const lines = ["⭐ <b>Сохранённые вакансии:</b>", ""];
    for (const s of saved.slice(0, 15)) {
      lines.push(`• <a href="${escapeHtml(s.url)}">${escapeHtml(s.title)}</a> — ${escapeHtml(s.company)} (${s.score}/100)`);
    }
    await ctx.reply(lines.join("\n"), {
      parse_mode: "HTML",
      link_preview_options: { is_disabled: true },
    });
  });

  bot.command("muted", async (ctx) => {
    const muted = store.getMutedCompanies();
    if (muted.length === 0) {
      await ctx.reply("🚫 Чёрный список компаний пуст.");
      return;
    }
    await ctx.reply(
      `🚫 <b>Скрытые компании:</b>\n${muted.map((c) => `• ${escapeHtml(c)}`).join("\n")}\n\nЧтобы вернуть: <code>/unmute Название</code>`,
      { parse_mode: "HTML" }
    );
  });

  bot.command("unmute", async (ctx) => {
    const name = ctx.match?.trim();
    if (!name) {
      await ctx.reply("Укажи название компании: <code>/unmute CompanyName</code>", { parse_mode: "HTML" });
      return;
    }
    const ok = store.unmuteCompany(name);
    await ctx.reply(ok ? `✅ Компания «${name}» убрана из чёрного списка.` : `Не нашёл «${name}» в чёрном списке.`);
  });

  bot.command("pause", async (ctx) => {
    store.setPaused(true);
    await ctx.reply("⏸ Автоматические проверки поставлены на паузу. Включить обратно: /resume");
  });

  bot.command("resume", async (ctx) => {
    store.setPaused(false);
    await ctx.reply("▶️ Автоматические проверки возобновлены!");
  });

  bot.on("callback_query:data", async (ctx) => {
    const data = ctx.callbackQuery.data;
    const [action, shortId] = data.split(":");
    const match = shortId ? recentAlerts.get(shortId) : undefined;

    if (!match) {
      await ctx.answerCallbackQuery({ text: "Кнопка устарела (бот был перезапущен)." });
      return;
    }

    if (action === "save") {
      const added = store.saveJob({
        id: shortId,
        title: match.job.title,
        company: match.job.company,
        url: match.job.url,
        source: match.job.source,
        score: match.score,
        savedAt: new Date().toISOString(),
      });
      await ctx.answerCallbackQuery({
        text: added ? "⭐ Вакансия сохранена (/saved)" : "Уже в сохранённых",
      });
    } else if (action === "mute") {
      const added = store.muteCompany(match.job.company);
      await ctx.answerCallbackQuery({
        text: added
          ? `🚫 ${match.job.company} больше не будет присылаться`
          : `${match.job.company} уже скрыта`,
      });
    }
  });

  return bot;
}
