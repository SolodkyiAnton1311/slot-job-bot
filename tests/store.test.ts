import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { StateStore } from "../src/store.js";
import type { JobPosting } from "../src/types.js";

function sampleJob(overrides: Partial<JobPosting> = {}): JobPosting {
  return {
    source: "linkedin",
    externalId: "100",
    title: "HTML5 Slot Developer",
    company: "BGaming",
    url: "https://linkedin.com/jobs/view/100",
    location: "Warsaw, Poland",
    description: "PixiJS TypeScript slots",
    salaryRaw: "",
    isRemote: true,
    hasRelocation: false,
    tags: [],
    scrapedAt: new Date().toISOString(),
    ...overrides,
  };
}

test("deduplicates same job across different sources and persists muted companies", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "slot-bot-test-"));
  const stateFile = path.join(tmpDir, "state.json");

  const store = new StateStore(stateFile);
  const jobLinkedIn = sampleJob();
  const jobInGameJob = sampleJob({
    source: "ingamejob",
    externalId: "bgaming-html5",
    url: "https://ingamejob.com/en/job/bgaming-html5",
  });

  assert.equal(store.isSeen(jobLinkedIn), false);
  store.markSeen(jobLinkedIn);
  store.save();

  const reloaded = new StateStore(stateFile);
  assert.equal(reloaded.isSeen(jobLinkedIn), true);
  // Same company + title from another board should also be deduplicated!
  assert.equal(reloaded.isSeen(jobInGameJob), true);

  assert.equal(reloaded.muteCompany("SpamStudio"), true);
  assert.deepEqual(reloaded.getMutedCompanies(), ["SpamStudio"]);
  assert.equal(reloaded.unmuteCompany("spamstudio"), true);
  assert.deepEqual(reloaded.getMutedCompanies(), []);

  fs.rmSync(tmpDir, { recursive: true, force: true });
});
