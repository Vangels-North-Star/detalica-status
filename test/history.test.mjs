import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { dayOf, dayStateOf, emptyHistory, lastDays, record, stateOf, uptimeOf } from "../src/history.mjs";

const SLOW = { slowMs: 4000 };
const check = (at, ok, ms = 200) => ({ at, ok, ms, status: ok ? 200 : 502, error: ok ? null : "HTTP 502" });

describe("stateOf", () => {
  it("is up after a quick good check, degraded after a slow one", () => {
    assert.equal(stateOf([check("2026-10-14T10:00:00Z", true)], 4000), "up");
    assert.equal(stateOf([check("2026-10-14T10:00:00Z", true, 9000)], 4000), "degraded");
  });

  it("calls one failure degraded and two in a row down", () => {
    const one = [check("2026-10-14T10:00:00Z", true), check("2026-10-14T10:05:00Z", false)];
    assert.equal(stateOf(one, 4000), "degraded");
    assert.equal(stateOf([...one, check("2026-10-14T10:10:00Z", false)], 4000), "down");
  });

  it("is unknown before the first check", () => {
    assert.equal(stateOf([], 4000), "unknown");
  });
});

describe("record", () => {
  it("counts checks per Skopje day, not per UTC day", () => {
    // 23:30 UTC on the 13th is already the 14th in Skopje (UTC+2 in October).
    const history = record(emptyHistory(), "api", check("2026-10-13T23:30:00Z", false), SLOW);
    assert.deepEqual(history.services.api.days, { "2026-10-14": { checks: 1, failed: 1, slow: 0 } });
  });

  it("opens an outage at the first of two failures and closes it on the next good check", () => {
    let history = emptyHistory();
    history = record(history, "api", check("2026-10-14T10:00:00Z", false), SLOW);
    assert.equal(history.services.api.outages.length, 0);
    history = record(history, "api", check("2026-10-14T10:05:00Z", false), SLOW);
    assert.deepEqual(history.services.api.outages, [{ startedAt: "2026-10-14T10:00:00Z", endedAt: null }]);
    history = record(history, "api", check("2026-10-14T10:10:00Z", false), SLOW);
    assert.equal(history.services.api.outages.length, 1);
    history = record(history, "api", check("2026-10-14T10:15:00Z", true), SLOW);
    assert.deepEqual(history.services.api.outages, [
      { startedAt: "2026-10-14T10:00:00Z", endedAt: "2026-10-14T10:15:00Z" },
    ]);
  });

  it("keeps twelve recent checks and 90 days", () => {
    let history = emptyHistory();
    for (let i = 0; i < 20; i++) history = record(history, "api", check(new Date(Date.UTC(2026, 9, 14, 10, i)).toISOString(), true), SLOW);
    assert.equal(history.services.api.recent.length, 12);

    history.services.api.days["2026-01-01"] = { checks: 5, failed: 5, slow: 0 };
    history = record(history, "api", check("2026-10-14T11:00:00Z", true), SLOW);
    assert.equal(history.services.api.days["2026-01-01"], undefined);
  });

  it("does not change the history it was given", () => {
    const before = emptyHistory();
    record(before, "api", check("2026-10-14T10:00:00Z", true), SLOW);
    assert.deepEqual(before, emptyHistory());
  });
});

describe("uptime and days", () => {
  it("rounds uptime down, so 99.999 never reads as 100", () => {
    assert.equal(uptimeOf({ days: { a: { checks: 100000, failed: 1 } } }), 99.99);
    assert.equal(uptimeOf({ days: {} }), null);
  });

  it("colours a day by its share of failures", () => {
    assert.equal(dayStateOf(undefined), "none");
    assert.equal(dayStateOf({ checks: 288, failed: 0 }), "up");
    assert.equal(dayStateOf({ checks: 288, failed: 6 }), "degraded");
    assert.equal(dayStateOf({ checks: 288, failed: 100 }), "down");
  });

  it("lists 90 consecutive days ending today", () => {
    const days = lastDays("2026-10-14T12:00:00Z");
    assert.equal(days.length, 90);
    assert.equal(days.at(-1), "2026-10-14");
    assert.equal(days[0], "2026-07-17");
    assert.equal(dayOf("2026-10-14T12:00:00Z"), "2026-10-14");
  });
});
