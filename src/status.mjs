import { AUTO_INCIDENT, TEXT_LANGUAGES } from "./i18n.mjs";
import { stateOf, uptimeOf } from "./history.mjs";

/**
 * status.json: what the apps read for their banner and what the page draws.
 * Its shape is the contract with detalica-fe, detalica-admin and
 * detalica-mobile — add fields, never rename them.
 */

export const STATUS_VERSION = 1;
export const SEVERITIES = ["maintenance", "degraded", "down"];
const INCIDENT_STATUSES = ["open", "resolved"];
const RANK = { operational: 0, unknown: 0, maintenance: 1, degraded: 2, down: 3 };

export const enabledServices = (catalogue) => catalogue.services.filter((s) => s.enabled !== false);

const isText = (value) => typeof value === "string" && value.trim().length > 0;

/**
 * Checks incidents.json, the file Vangel edits by hand, and names every
 * mistake at once so a typo fails the build instead of publishing nonsense.
 */
export const validateIncidents = (file, catalogue) => {
  const known = new Set(catalogue.services.map((s) => s.id));
  const errors = [];
  const incidents = Array.isArray(file?.incidents) ? file.incidents : null;
  if (!incidents) return { incidents: [], errors: ['incidents.json needs an "incidents" list'] };

  const ids = new Set();
  incidents.forEach((incident, index) => {
    const where = `incident ${index + 1}${incident?.id ? ` (${incident.id})` : ""}`;
    if (!isText(incident?.id)) errors.push(`${where}: "id" is required`);
    else if (ids.has(incident.id)) errors.push(`${where}: "id" is used twice`);
    else ids.add(incident.id);
    if (!INCIDENT_STATUSES.includes(incident?.status)) errors.push(`${where}: "status" must be open or resolved`);
    if (!SEVERITIES.includes(incident?.severity)) errors.push(`${where}: "severity" must be ${SEVERITIES.join(", ")}`);
    if (!isText(incident?.title?.mk) || !isText(incident?.title?.en)) {
      errors.push(`${where}: "title" needs at least mk and en`);
    }
    if (incident?.message !== undefined && (!isText(incident.message?.mk) || !isText(incident.message?.en))) {
      errors.push(`${where}: "message" needs at least mk and en`);
    }
    if (Number.isNaN(Date.parse(incident?.startedAt))) errors.push(`${where}: "startedAt" must be a date`);
    if (incident?.status === "resolved" && Number.isNaN(Date.parse(incident?.resolvedAt))) {
      errors.push(`${where}: a resolved incident needs "resolvedAt"`);
    }
    for (const service of incident?.services ?? []) {
      if (!known.has(service)) errors.push(`${where}: unknown service "${service}"`);
    }
  });
  return { incidents, errors };
};

/** Fills a language the author left out with English, so every app has text. */
const allLanguages = (text) =>
  text ? Object.fromEntries(TEXT_LANGUAGES.map((lang) => [lang, text[lang] ?? text.en])) : undefined;

const manualIncident = (incident) => ({
  id: incident.id,
  status: incident.status,
  severity: incident.severity,
  services: incident.services ?? [],
  title: allLanguages(incident.title),
  ...(incident.message ? { message: allLanguages(incident.message) } : {}),
  startedAt: incident.startedAt,
  ...(incident.resolvedAt ? { resolvedAt: incident.resolvedAt } : {}),
  auto: false,
});

/** One incident per outage the checks saw, worded from the service's name. */
const autoIncidents = (services, history) =>
  services.flatMap((service) =>
    (history.services[service.id]?.outages ?? []).map((outage) => ({
      id: `auto-${service.id}-${Date.parse(outage.startedAt)}`,
      status: outage.endedAt ? "resolved" : "open",
      severity: "down",
      services: [service.id],
      title: Object.fromEntries(TEXT_LANGUAGES.map((l) => [l, AUTO_INCIDENT.title[l](service.name[l] ?? service.name.en)])),
      message: { ...AUTO_INCIDENT.message },
      startedAt: outage.startedAt,
      ...(outage.endedAt ? { resolvedAt: outage.endedAt } : {}),
      auto: true,
    })),
  );

const worst = (states) => states.reduce((a, b) => (RANK[b] > RANK[a] ? b : a), "operational");

/** The whole status document from the catalogue, the history and the incidents. */
export const buildStatus = ({ catalogue, history, incidents, now }) => {
  const services = enabledServices(catalogue).map((service) => {
    const recorded = history.services[service.id];
    const last = recorded?.recent.at(-1);
    return {
      id: service.id,
      name: allLanguages(service.name),
      status: stateOf(recorded?.recent ?? [], catalogue.slowMs),
      checkedAt: last?.at ?? null,
      responseMs: last?.ms ?? null,
      uptime90: uptimeOf(recorded),
    };
  });

  const all = [...incidents.map(manualIncident), ...autoIncidents(enabledServices(catalogue), history)].sort(
    (a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt),
  );
  const open = all.filter((i) => i.status === "open");
  const overall = services.every((s) => s.status === "unknown") && !open.length
    ? "unknown"
    : worst([...services.map((s) => (s.status === "up" ? "operational" : s.status)), ...open.map((i) => i.severity)]);

  return {
    version: STATUS_VERSION,
    generatedAt: new Date(now).toISOString(),
    overall,
    services,
    incidents: all,
  };
};
