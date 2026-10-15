import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { emptyHistory, record } from "../src/history.mjs";
import { buildStatus, validateIncidents } from "../src/status.mjs";

const catalogue = {
  slowMs: 4000,
  services: [
    { id: "api", name: { mk: "Сервер", en: "Server", al: "Serveri" }, check: { type: "http", url: "x" } },
    { id: "admin", name: { mk: "Админ", en: "Admin" }, check: { type: "http", url: "y" } },
    { id: "suppliers", enabled: false, name: { mk: "Д", en: "S" }, check: { type: "http", url: "z" } },
  ],
};
const NOW = "2026-10-14T12:00:00Z";
const check = (at, ok) => ({ at, ok, ms: 100, status: ok ? 200 : 502, error: ok ? null : "HTTP 502" });

const fiscal = {
  id: "2026-10-14-fiscal",
  status: "open",
  severity: "degraded",
  services: ["api"],
  title: { mk: "Фискалното печатење е бавно", en: "Fiscal printing is slow" },
  message: { mk: "Работиме на тоа.", en: "We are on it." },
  startedAt: "2026-10-14T11:00:00+02:00",
};

describe("validateIncidents", () => {
  it("accepts a well-formed incident", () => {
    assert.deepEqual(validateIncidents({ incidents: [fiscal] }, catalogue).errors, []);
  });

  it("names every mistake at once", () => {
    const { errors } = validateIncidents(
      {
        incidents: [
          { ...fiscal, status: "closed", severity: "bad", services: ["printer"] },
          { ...fiscal, title: { en: "Only English" } },
          { ...fiscal, id: "other", status: "resolved" },
        ],
      },
      catalogue,
    );
    assert.equal(errors.length, 6);
    assert.match(errors.join("\n"), /status/);
    assert.match(errors.join("\n"), /unknown service "printer"/);
    assert.match(errors.join("\n"), /used twice/);
    assert.match(errors.join("\n"), /resolvedAt/);
  });

  it("refuses a file without the list", () => {
    assert.equal(validateIncidents({}, catalogue).errors.length, 1);
  });
});

describe("buildStatus", () => {
  it("leaves disabled services out and reads unknown before the first check", () => {
    const status = buildStatus({ catalogue, history: emptyHistory(), incidents: [], now: NOW });
    assert.deepEqual(status.services.map((s) => s.id), ["api", "admin"]);
    assert.equal(status.overall, "unknown");
    assert.equal(status.version, 1);
  });

  it("is operational when every check passed and nothing is open", () => {
    let history = record(emptyHistory(), "api", check(NOW, true), catalogue);
    history = record(history, "admin", check(NOW, true), catalogue);
    const status = buildStatus({ catalogue, history, incidents: [], now: NOW });
    assert.equal(status.overall, "operational");
    assert.equal(status.services[0].uptime90, 100);
  });

  it("raises a manual incident's severity to the overall state and fills Albanian from English", () => {
    let history = record(emptyHistory(), "api", check(NOW, true), catalogue);
    history = record(history, "admin", check(NOW, true), catalogue);
    const status = buildStatus({ catalogue, history, incidents: [fiscal], now: NOW });
    assert.equal(status.overall, "degraded");
    assert.equal(status.incidents[0].title.al, "Fiscal printing is slow");
    assert.equal(status.incidents[0].auto, false);
    assert.equal(status.services[1].name.al, "Admin");
  });

  it("turns two failed checks into an open automatic incident worded in three languages", () => {
    let history = record(emptyHistory(), "api", check("2026-10-14T11:50:00Z", false), catalogue);
    history = record(history, "api", check("2026-10-14T11:55:00Z", false), catalogue);
    const status = buildStatus({ catalogue, history, incidents: [], now: NOW });
    assert.equal(status.overall, "down");
    const [incident] = status.incidents;
    assert.equal(incident.id, `auto-api-${Date.parse("2026-10-14T11:50:00Z")}`);
    assert.equal(incident.status, "open");
    assert.equal(incident.title.mk, "Сервер не одговара");
    assert.equal(incident.title.al, "Serveri nuk përgjigjet");
    assert.equal(incident.auto, true);
  });

  it("does not let a resolved incident move the overall state", () => {
    let history = record(emptyHistory(), "api", check(NOW, true), catalogue);
    history = record(history, "admin", check(NOW, true), catalogue);
    const resolved = { ...fiscal, status: "resolved", resolvedAt: "2026-10-14T11:30:00+02:00" };
    assert.equal(buildStatus({ catalogue, history, incidents: [resolved], now: NOW }).overall, "operational");
  });
});
