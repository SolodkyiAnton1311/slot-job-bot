import type { AppConfig } from "../config.js";
import type { JobScraper } from "./base.js";
import { CvOnlineScraper } from "./cvonline.js";
import { DjinniScraper } from "./djinni.js";
import { DouEuScraper, DouUaScraper } from "./dou.js";
import { HitmarkerScraper } from "./hitmarker.js";
import { InGameJobScraper } from "./ingamejob.js";
import { JustJoinItScraper } from "./justjoinit.js";
import { LinkedInScraper } from "./linkedin.js";
import {
  BulldogJobScraper,
  CvBankasLtScraper,
  CvKeskusEeScraper,
  GrsRecruitmentScraper,
  JobsInMaltaScraper,
  VisiDarbiLvScraper,
} from "./localBoards.js";
import { NoFluffJobsScraper } from "./nofluffjobs.js";
import {
  CyprusWorkScraper,
  HelloWorldRsScraper,
  HrGeScraper,
  RabotaMdScraper,
  StaffAmScraper,
} from "./regional.js";
import { CustomRssScraper } from "./rss.js";
import { SkillShotScraper } from "./skillshot.js";

export function buildScrapers(config: AppConfig): JobScraper[] {
  const registry: Record<string, () => JobScraper> = {
    linkedin: () => new LinkedInScraper(),
    skillshot: () => new SkillShotScraper(),
    ingamejob: () => new InGameJobScraper(),
    djinni: () => new DjinniScraper(),
    dou_ua: () => new DouUaScraper(),
    dou_eu: () => new DouEuScraper(),
    justjoinit: () => new JustJoinItScraper(),
    nofluffjobs: () => new NoFluffJobsScraper(),
    hitmarker: () => new HitmarkerScraper(),
    cv_ee: () => new CvOnlineScraper("cv_ee", "https://www.cv.ee", "Estonia", "en"),
    cv_lv: () => new CvOnlineScraper("cv_lv", "https://www.cv.lv", "Latvia", "en"),
    cv_lt: () => new CvOnlineScraper("cv_lt", "https://www.cvonline.lt", "Lithuania", "en"),
    staff_am: () => new StaffAmScraper(),
    helloworld_rs: () => new HelloWorldRsScraper(),
    hr_ge: () => new HrGeScraper(),
    rabota_md: () => new RabotaMdScraper(),
    cypruswork_cy: () => new CyprusWorkScraper(),
    bulldogjob_pl: () => new BulldogJobScraper(),
    jobsinmalta_mt: () => new JobsInMaltaScraper(),
    grs_cy_mt: () => new GrsRecruitmentScraper(),
    cvbankas_lt: () => new CvBankasLtScraper(),
    cvkeskus_ee: () => new CvKeskusEeScraper(),
    visidarbi_lv: () => new VisiDarbiLvScraper(),
  };

  const scrapers: JobScraper[] = [];
  for (const name of config.enabledSources) {
    const factory = registry[name];
    if (factory) {
      scrapers.push(factory());
    } else {
      console.warn(`[scrapers] Unknown source "${name}" in ENABLED_SOURCES`);
    }
  }

  if (config.customRssFeeds.length > 0) {
    scrapers.push(new CustomRssScraper(config.customRssFeeds));
  }

  return scrapers;
}
