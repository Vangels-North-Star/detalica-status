import https from "node:https";
import { randomBytes } from "node:crypto";

/**
 * One check of one service. Every probe answers the same shape, so a new kind
 * of check is one more entry in PROBES and nothing else changes.
 *
 * @typedef {{ at: string, ok: boolean, ms: number, status: number | null, error: string | null }} CheckResult
 */

const outcome = (startedAt, ok, status, error = null) => ({
  at: new Date(startedAt).toISOString(),
  ok,
  ms: Date.now() - startedAt,
  status,
  error,
});

const matchesJson = (body, expected) =>
  Object.entries(expected).every(([key, value]) => body?.[key] === value);

/** An HTTP(S) address answers with an expected status and, optionally, JSON fields. */
export const probeHttp = async (check, { timeoutMs, fetchImpl = fetch }) => {
  const startedAt = Date.now();
  const expectStatus = check.expectStatus ?? [200];
  try {
    const res = await fetchImpl(check.url, {
      redirect: "manual",
      signal: AbortSignal.timeout(timeoutMs),
      headers: { "user-agent": "detalica-status" },
    });
    if (!expectStatus.includes(res.status)) {
      return outcome(startedAt, false, res.status, `HTTP ${res.status}`);
    }
    if (check.expectJson) {
      const body = await res.json().catch(() => null);
      if (!matchesJson(body, check.expectJson)) {
        return outcome(startedAt, false, res.status, "unexpected answer");
      }
    }
    return outcome(startedAt, true, res.status);
  } catch (err) {
    return outcome(startedAt, false, null, err?.name === "TimeoutError" ? "timeout" : String(err?.message ?? err));
  }
};

/**
 * A WebSocket server answers the opening handshake. Without a token the
 * Detalica server refuses with 401 — which still proves it is there; a dead
 * backend answers 502 from the proxy instead, or nothing at all.
 */
export const probeWebSocket = (check, { timeoutMs, requestImpl = https.request }) =>
  new Promise((resolve) => {
    const startedAt = Date.now();
    const expectStatus = check.expectStatus ?? [101];
    const url = new URL(check.url.replace(/^ws/, "http"));
    let settled = false;
    const finish = (status, error) => {
      if (settled) return;
      settled = true;
      const ok = status !== null && expectStatus.includes(status);
      resolve(outcome(startedAt, ok, status, ok ? null : (error ?? `HTTP ${status}`)));
      req.destroy();
    };
    const req = requestImpl({
      host: url.hostname,
      port: url.port || 443,
      path: `${url.pathname}${url.search}`,
      agent: false,
      headers: {
        Connection: "Upgrade",
        Upgrade: "websocket",
        "Sec-WebSocket-Version": "13",
        // Sixteen random bytes, as the protocol requires; any other length is a 400.
        "Sec-WebSocket-Key": randomBytes(16).toString("base64"),
        "User-Agent": "detalica-status",
      },
    });
    req.setTimeout(timeoutMs, () => finish(null, "timeout"));
    req.on("upgrade", (res, socket) => {
      socket.destroy();
      finish(res.statusCode);
    });
    req.on("response", (res) => {
      res.resume();
      finish(res.statusCode);
    });
    req.on("error", (err) => finish(null, String(err?.message ?? err)));
    req.end();
  });

export const PROBES = { http: probeHttp, websocket: probeWebSocket };

/** Checks one service from the catalogue. */
export const probe = (service, options) => {
  const run = PROBES[service.check?.type];
  if (!run) throw new Error(`Unknown check type "${service.check?.type}" for ${service.id}`);
  return run(service.check, options);
};
