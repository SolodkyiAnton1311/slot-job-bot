import "dotenv/config";

export interface AppConfig {
  telegramBotToken: string;
  telegramChatId: string;
  checkIntervalMinutes: number;
  minMatchScore: number;
  excludeSocialCasino: boolean;
  includeGeneralUnity: boolean;
  minSalaryUsdGross: number;
  salaryTolerance: number;
  includeUndisclosedSalary: boolean;
  enabledSources: string[];
  customRssFeeds: string[];
  geminiApiKey: string;
  geminiModel: string;
  aiFilterEnabled: boolean;
  coverLetterEnabled: boolean;
  maxCoverLettersPerRun: number;
  statePath: string;
}

function parseBool(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value === "") return fallback;
  return ["1", "true", "yes", "on"].includes(value.trim().toLowerCase());
}

function parseNum(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function loadConfig(): AppConfig {
  const enabledRaw =
    process.env.ENABLED_SOURCES ??
    "linkedin,skillshot,ingamejob,djinni,dou_ua,dou_eu,nofluffjobs,cv_ee,cv_lv,cv_lt,staff_am,helloworld_rs,hr_ge,rabota_md,bulldogjob_pl,jobsinmalta_mt,grs_cy_mt,cvbankas_lt,cvkeskus_ee";
  const customRssRaw = process.env.CUSTOM_RSS_FEEDS ?? "";

  return {
    telegramBotToken: (process.env.TELEGRAM_BOT_TOKEN ?? "").trim(),
    telegramChatId: (process.env.TELEGRAM_CHAT_ID ?? "").trim(),
    checkIntervalMinutes: parseNum(process.env.CHECK_INTERVAL_MINUTES, 20),
    minMatchScore: parseNum(process.env.MIN_MATCH_SCORE, 55),
    excludeSocialCasino: parseBool(process.env.EXCLUDE_SOCIAL_CASINO, false),
    includeGeneralUnity: parseBool(process.env.INCLUDE_GENERAL_UNITY, true),
    minSalaryUsdGross: parseNum(process.env.MIN_SALARY_USD_GROSS, 3000),
    salaryTolerance: parseNum(process.env.SALARY_TOLERANCE, 0.9),
    includeUndisclosedSalary: parseBool(process.env.INCLUDE_UNDISCLOSED_SALARY, true),
    enabledSources: enabledRaw
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
    customRssFeeds: customRssRaw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    geminiApiKey: (process.env.GEMINI_API_KEY ?? "").trim(),
    geminiModel: (process.env.GEMINI_MODEL || "gemini-3.5-flash-lite").trim(),
    aiFilterEnabled: parseBool(process.env.AI_FILTER_ENABLED, false),
    coverLetterEnabled: parseBool(process.env.COVER_LETTER_ENABLED, true),
    maxCoverLettersPerRun: parseNum(process.env.MAX_COVER_LETTERS_PER_RUN, 20),
    statePath: (process.env.STATE_PATH ?? "data/state.json").trim(),
  };
}

// === Tailored Profile Constants (Anton Solodkyi) ===
// Target countries: Poland, Lithuania, Ukraine, Estonia, Latvia, Malta, Cyprus (with relocation),
// plus Russian-speaking countries without SWIFT sanctions (Georgia, Armenia, Kazakhstan, Uzbekistan,
// Moldova, Azerbaijan, Kyrgyzstan, Israel, Serbia, Montenegro) + Remote.
export const TARGET_LOCATIONS: Record<string, string[]> = {
  Poland: [
    "poland", "polska", "warsaw", "warszawa", "krakow", "kraków", "wroclaw",
    "wrocław", "gdansk", "gdańsk", "poznan", "poznań", "katowice", "lodz", "łódź",
    "польша", "варшава",
  ],
  Lithuania: ["lithuania", "lietuva", "vilnius", "kaunas", "klaipeda", "klaipėda", "литва", "вильнюс"],
  Ukraine: ["ukraine", "україна", "украина", "kyiv", "kiev", "lviv", "kharkiv", "odesa", "dnipro"],
  Estonia: ["estonia", "eesti", "tallinn", "tartu", "эстония", "таллин"],
  Latvia: ["latvia", "latvija", "riga", "rīga", "латвия", "рига"],
  Malta: ["malta", "sliema", "st. julian", "st julian", "valletta", "gzira", "birkirkara", "swieqi", "мальта"],
  Cyprus: ["cyprus", "limassol", "nicosia", "larnaca", "paphos", "кипр", "лимассол", "никосия"],
  Georgia: ["georgia", "tbilisi", "batumi", "грузия", "тбилиси", "батуми"],
  Armenia: ["armenia", "yerevan", "армения", "ереван"],
  Kazakhstan: ["kazakhstan", "almaty", "astana", "казахстан", "алматы", "астана"],
  Uzbekistan: ["uzbekistan", "tashkent", "узбекистан", "ташкент"],
  Moldova: ["moldova", "chisinau", "chișinău", "молдова", "кишинев", "кишинёв"],
  Azerbaijan: ["azerbaijan", "baku", "азербайджан", "баку"],
  Kyrgyzstan: ["kyrgyzstan", "bishkek", "кыргызстан", "киргизия", "бишкек"],
  Israel: ["israel", "tel aviv", "haifa", "herzliya", "ramat gan", "израиль", "тель-авив"],
  Serbia: ["serbia", "belgrade", "novi sad", "сербия", "белград", "нови-сад"],
  Montenegro: ["montenegro", "podgorica", "budva", "tivat", "черногория", "подгорица", "будва"],
  Remote: [
    "remote", "удаленно", "удалённо", "віддалено", "zdalnie", "worldwide",
    "europe", "eu remote", "emea", "work from home", "wfh", "anywhere",
  ],
};

// Explicitly excluded SWIFT-sanctioned jurisdictions (Russia, Belarus)
export const SANCTIONED_LOCATIONS: string[] = [
  "russia", "russian federation", "россия", "рф", "moscow", "москва",
  "saint petersburg", "st. petersburg", "санкт-петербург", "спб",
  "novosibirsk", "kazan", "ekaterinburg", "yekaterinburg",
  "belarus", "беларусь", "белоруссия", "minsk", "минск", "гомель", "брест",
];

export const RELOCATION_KEYWORDS: string[] = [
  "relocation", "relocate", "релокац", "релокейт", "visa sponsorship",
  "relocation package", "relocation support", "relocation assistance",
];

// Known Real-Money Slot / iGaming Studios (strong positive signal)
export const KNOWN_REAL_MONEY_STUDIOS: string[] = [
  "evolution", "pragmatic play", "play'n go", "playn go", "playngo",
  "relax gaming", "nolimit city", "hacksaw gaming", "push gaming",
  "netent", "red tiger", "light & wonder", "light and wonder", "playtech",
  "games global", "microgaming", "yggdrasil", "quickspin", "thunderkick",
  "elk studios", "bgaming", "endorphina", "wazdan", "spinomenal",
  "amusnet", "egt digital", "betsoft", "evoplay", "gamzix", "onlyplay",
  "smartsoft", "spribe", "avatarux", "print studios", "stakelogic",
  "blueprint gaming", "swintt", "kalamba", "rubyplay", "booming games",
  "slotmill", "3 oaks", "playson", "booongo", "fugaso", "platipus",
  "mascot gaming", "novomatic", "greentube", "merkur", "isoftbet",
  "habanero", "ct interactive", "tom horn", "popiplay", "peter & sons",
  "fantasma", "4theplayer", "big time gaming", "raw igaming", "octoplay",
  "backseat gaming", "bullshark games", "slotopia", "tada gaming",
  "galaxsys", "pascal gaming", "softswiss", "slotegrator", "everymatrix",
  "betconstruct", "digitain", "gr8 tech", "soft2bet", "betsson", "kindred",
  "entain", "flutter", "bet365", "william hill", "evoke", "leovegas",
  "comeon", "casumo", "hero gaming", "kambi", "altenar", "pariplay",
  "wizard games", "neogames", "aspire global", "air dice", "synot",
  "apollo games", "kajot", "spinmatic", "mancala", "netgame", "gamebeat",
  "belatra", "turbo games", "inout games", "ela games", "slotmatrix",
  "hacksaw", "yggdrasil gaming", "bf games", "promatic", "gamomat",
  "igt", "aristocrat", "konami gaming", "everi", "bally", "ainsworth",
  "nuxgame", "atlas live", "megafair", "favbet", "pin-up",
  "openbox gaming", "openbox", "elbet", "nsoft", "betby", "beter",
  "gaming corps", "spadegaming", "golden race", "kiron", "barbara bang",
  "pg soft", "pocket games soft", "revolver gaming", "iron dog", "1x2 network",
  "leap gaming", "gameart", "ka gaming", "zitro", "amatic", "fazi",
  "ct gaming", "just for the win", "stormcraft", "all41", "foxium",
  "alchemy gaming", "spinplay", "pear fiction", "northern lights gaming",
];

// Social Casino studios & terms to exclude when excludeSocialCasino=true
export const SOCIAL_CASINO_COMPANIES: string[] = [
  "bagelcode", "playtika", "product madness", "sciplay", "huuuge", "huuge",
  "murka", "zynga", "big fish", "kamagames", "doubledown", "gsn games",
  "playstudios", "slotomania", "aristocrat social", "pixel united",
  "plumbee", "socialpoint", "jam city", "scopely", "moon active",
  "coin master", "ruby seven", "flowplay", "super lucky casino",
  "tangelo games", "akamon", "grandwin social",
];

export const SOCIAL_CASINO_KEYWORDS: string[] = [
  "social casino", "social slots", "social gambling", "free-to-play casino",
  "f2p casino", "sweepstakes casino", "sweeps casino", "coin master",
  "no real money", "virtual currency only", "социальное казино", "социальных казино",
];

// Approximate FX rates to USD (monthly gross)
export const CURRENCY_TO_USD: Record<string, number> = {
  usd: 1.0,
  $: 1.0,
  eur: 1.08,
  "€": 1.08,
  gbp: 1.27,
  "£": 1.27,
  pln: 0.25,
  "zł": 0.25,
  zl: 0.25,
  uah: 0.024,
  "₴": 0.024,
};
