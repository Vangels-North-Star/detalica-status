/**
 * What the checks have seen, kept small enough to commit every five minutes:
 * the last few results per service, one counter per day for 90 days, and the
 * outages (two failed checks in a row until the next good one).
 */

export const HISTORY_DAYS = 90;
export const RECENT_CHECKS = 12;
export const TIME_ZONE = "Europe/Skopje";

const dayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** The venue's calendar day (Skopje) an instant falls on, as YYYY-MM-DD. */
export const dayOf = (instant) => dayFormat.format(new Date(instant));

/** The last `count` calendar days ending with `now`'s, oldest first. */
export const lastDays = (now, count = HISTORY_DAYS) => {
  const days = [];
  for (let i = count - 1; i >= 0; i--) days.push(dayOf(new Date(now).getTime() - i * 86_400_000));
  return [...new Set(days)];
};

export const emptyHistory = () => ({ version: 1, services: {} });

const emptyService = () => ({ recent: [], days: {}, outages: [] });

/**
 * up: the last check passed in time. degraded: it passed slowly, or it is the
 * first failure (one failed check is often the network, not Detalica).
 * down: the last two failed. unknown: never checked.
 */
export const stateOf = (recent, slowMs) => {
  const last = recent.at(-1);
  if (!last) return "unknown";
  if (last.ok) return last.ms > slowMs ? "degraded" : "up";
  return recent.at(-2)?.ok === false ? "down" : "degraded";
};

/** Adds one service's check result to the history, returning a new history. */
export const record = (history, serviceId, result, { slowMs }) => {
  const previous = history.services[serviceId] ?? emptyService();
  const recent = [...previous.recent, result].slice(-RECENT_CHECKS);

  const day = dayOf(result.at);
  const counter = previous.days[day] ?? { checks: 0, failed: 0, slow: 0 };
  const days = {
    ...previous.days,
    [day]: {
      checks: counter.checks + 1,
      failed: counter.failed + (result.ok ? 0 : 1),
      slow: counter.slow + (result.ok && result.ms > slowMs ? 1 : 0),
    },
  };
  const keep = new Set(lastDays(result.at));
  for (const key of Object.keys(days)) if (!keep.has(key)) delete days[key];

  const outages = previous.outages.map((o) => ({ ...o }));
  const open = outages.find((o) => !o.endedAt);
  const state = stateOf(recent, slowMs);
  if (state === "down" && !open) {
    outages.push({ startedAt: recent.at(-2).at, endedAt: null });
  } else if (result.ok && open) {
    open.endedAt = result.at;
  }
  const oldest = Date.parse(result.at) - HISTORY_DAYS * 86_400_000;
  const kept = outages.filter((o) => !o.endedAt || Date.parse(o.endedAt) >= oldest);

  return {
    ...history,
    services: { ...history.services, [serviceId]: { recent, days, outages: kept } },
  };
};

/** Share of passed checks over the kept days, as a percentage, or null without data. */
export const uptimeOf = (serviceHistory) => {
  const totals = Object.values(serviceHistory?.days ?? {}).reduce(
    (sum, d) => ({ checks: sum.checks + d.checks, failed: sum.failed + d.failed }),
    { checks: 0, failed: 0 },
  );
  if (!totals.checks) return null;
  return Math.floor(((totals.checks - totals.failed) / totals.checks) * 10_000) / 100;
};

/** How one day looked: no data, all good, some failures, or mostly down. */
export const dayStateOf = (counter) => {
  if (!counter?.checks) return "none";
  if (!counter.failed) return "up";
  return counter.failed / counter.checks < 0.1 ? "degraded" : "down";
};
