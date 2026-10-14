import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { renderPage } from "../src/page.mjs";
import { emptyHistory, record } from "../src/history.mjs";

const NOW = "2026-10-14T12:00:00Z";
const history = record(emptyHistory(), "api", { at: NOW, ok: true, ms: 120, status: 200, error: null }, { slowMs: 4000 });
const status = {
  version: 1,
  generatedAt: NOW,
  overall: "degraded",
  services: [{ id: "api", name: { mk: "Сервер", en: "Server", al: "Serveri" }, status: "up", uptime90: 100 }],
  incidents: [
    {
      id: "fiscal",
      status: "open",
      severity: "degraded",
      services: ["api"],
      title: { mk: "Фискалното печатење е бавно", en: "Fiscal <b>printing</b> is slow", al: "x" },
      message: { mk: "Работиме на тоа.", en: "We are on it.", al: "x" },
      startedAt: "2026-10-14T09:00:00Z",
    },
  ],
};

describe("renderPage", () => {
  it("writes the Macedonian page with Skopje times and a link to English", () => {
    const html = renderPage({ status, history, lang: "mk", otherHref: "en/" });
    assert.match(html, /<html lang="mk">/);
    assert.match(html, /Некои системи работат побавно/);
    assert.match(html, /Фискалното печатење е бавно/);
    assert.match(html, /Почна 14\.10\.2026 11:00/);
    assert.match(html, /href="en\/"/);
    assert.equal(html.match(/class="bar /g).length, 90);
    assert.match(html, /class="bar up" title="2026-10-14"/);
  });

  it("escapes incident text in the English page", () => {
    const html = renderPage({ status, history, lang: "en", otherHref: "../" });
    assert.match(html, /Fiscal &lt;b&gt;printing&lt;\/b&gt; is slow/);
    assert.match(html, /100\.00% uptime over 90 days/);
  });

  it("says when there were no past problems", () => {
    const html = renderPage({ status: { ...status, incidents: [] }, history, lang: "en", otherHref: "../" });
    assert.match(html, /No problems in the last 14 days/);
    assert.doesNotMatch(html, /Current problems/);
  });
});
