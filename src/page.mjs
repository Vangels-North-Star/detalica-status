import { PAGE } from "./i18n.mjs";
import { dayStateOf, lastDays, TIME_ZONE } from "./history.mjs";

/** The static page, one file per language, with no script and nothing external. */

const PAST_DAYS = 14;

const escapeHtml = (value) =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

// Formatted by hand: Node on the runner has the data, but the result must not
// depend on which locale data a build machine ships with.
const when = (instant) => {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: TIME_ZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date(instant))
      .map((p) => [p.type, p.value]),
  );
  return `${parts.day}.${parts.month}.${parts.year} ${parts.hour}:${parts.minute}`;
};

const STYLE = `
:root{--bg:#fff;--surface:#f7f7f5;--text:#37352f;--muted:#787774;--line:#e9e9e7;--accent:#6466f1;
--up:#2f9e6e;--degraded:#d9a300;--down:#d44c47;--maintenance:#6466f1;--none:#e3e2e0}
@media (prefers-color-scheme:dark){:root{--bg:#191919;--surface:#202020;--text:#e6e6e4;--muted:#9b9a97;
--line:#2f2f2f;--none:#373737}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);font:15px/1.55 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}
main{max-width:760px;margin:0 auto;padding:32px 16px 48px}
header{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:24px}
.brand{font-weight:700;font-size:18px}.brand span{color:var(--accent)}
a{color:var(--accent)}
h1{font-size:24px;margin:0 0 12px}h2{font-size:16px;margin:32px 0 12px}
.overall{border-radius:10px;padding:16px 18px;font-weight:600;color:#fff}
.overall.operational{background:var(--up)}.overall.degraded{background:var(--degraded)}
.overall.down{background:var(--down)}.overall.maintenance{background:var(--maintenance)}.overall.unknown{background:var(--muted)}
.card{border:1px solid var(--line);border-radius:10px;padding:14px 16px;margin-bottom:10px;background:var(--bg)}
.incident{border-left:4px solid var(--degraded)}.incident.down{border-left-color:var(--down)}
.incident.maintenance{border-left-color:var(--maintenance)}
.incident h3{font-size:15px;margin:0 0 4px}.incident p{margin:0 0 6px}
.meta{color:var(--muted);font-size:13px}
.row{display:flex;justify-content:space-between;align-items:baseline;gap:12px;flex-wrap:wrap}
.name{font-weight:600}
.pill{font-size:13px;font-weight:600}.pill.up{color:var(--up)}.pill.degraded{color:var(--degraded)}
.pill.down{color:var(--down)}.pill.unknown{color:var(--muted)}
.bars{display:flex;gap:2px;height:28px;margin:10px 0 4px}
.bar{flex:1;border-radius:2px;background:var(--none);min-width:0}
.bar.up{background:var(--up)}.bar.degraded{background:var(--degraded)}.bar.down{background:var(--down)}
.scale{display:flex;justify-content:space-between;color:var(--muted);font-size:12px}
footer{margin-top:32px;color:var(--muted);font-size:13px}
`;

const incidentCard = (incident, lang, t) => `
<div class="card incident ${incident.severity}">
  <h3>${escapeHtml(incident.title[lang])}</h3>
  ${incident.message ? `<p>${escapeHtml(incident.message[lang])}</p>` : ""}
  <div class="meta">${escapeHtml(t.severity[incident.severity])} · ${t.started} ${when(incident.startedAt)}${
    incident.resolvedAt ? ` · ${t.resolved} ${when(incident.resolvedAt)}` : ` · ${t.ongoing}`
  }</div>
</div>`;

const serviceCard = (service, serviceHistory, days, lang, t) => {
  const bars = days
    .map((day) => {
      const state = dayStateOf(serviceHistory?.days?.[day]);
      return `<div class="bar ${state}" title="${day}"></div>`;
    })
    .join("");
  return `
<div class="card">
  <div class="row"><span class="name">${escapeHtml(service.name[lang])}</span>
  <span class="pill ${service.status}">${t.service[service.status]}</span></div>
  <div class="bars" aria-hidden="true">${bars}</div>
  <div class="scale"><span>${t.daysAgo}</span><span>${t.uptime(service.uptime90)}</span><span>${t.today}</span></div>
</div>`;
};

/** The page in one language; `otherHref` points at the same page in the other. */
export const renderPage = ({ status, history, lang, otherHref }) => {
  const t = PAGE[lang];
  const now = Date.parse(status.generatedAt);
  const days = lastDays(now);
  const open = status.incidents.filter((i) => i.status === "open");
  const since = now - PAST_DAYS * 86_400_000;
  const past = status.incidents.filter((i) => i.status === "resolved" && Date.parse(i.resolvedAt) >= since);

  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="refresh" content="300">
<title>${t.title}</title>
<meta name="description" content="${escapeHtml(t.about)}">
<style>${STYLE}</style>
</head>
<body>
<main>
<header><div class="brand">Detalica <span>status</span></div><a href="${otherHref}" hreflang="${
    lang === "mk" ? "en" : "mk"
  }">${t.switchTo}</a></header>
<h1>${t.heading}</h1>
<div class="overall ${status.overall}" role="status">${t.overall[status.overall]}</div>
${open.length ? `<h2>${t.openIncidents}</h2>${open.map((i) => incidentCard(i, lang, t)).join("")}` : ""}
<h2>${t.services}</h2>
${status.services.map((s) => serviceCard(s, history.services[s.id], days, lang, t)).join("")}
<h2>${t.pastIncidents}</h2>
${past.length ? past.map((i) => incidentCard(i, lang, t)).join("") : `<p class="meta">${t.noPastIncidents}</p>`}
<footer><p>${t.updated}: ${when(status.generatedAt)} (${t.zone})</p>
<p>${t.about}</p></footer>
</main>
</body>
</html>
`;
};
