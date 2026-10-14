import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";

import http from "node:http";

import { probe, probeHttp, probeWebSocket } from "../src/probe.mjs";

const answer = (status, body) => async () => ({ status, json: async () => body });

describe("probeHttp", () => {
  it("passes on an expected status and JSON fields", async () => {
    const result = await probeHttp(
      { url: "https://x", expectStatus: [200], expectJson: { healthy: true } },
      { timeoutMs: 1000, fetchImpl: answer(200, { healthy: true, status: "ok" }) },
    );
    assert.equal(result.ok, true);
    assert.equal(result.status, 200);
  });

  it("fails on another status, or on JSON that says unhealthy", async () => {
    const bad = await probeHttp({ url: "https://x" }, { timeoutMs: 1000, fetchImpl: answer(502) });
    assert.deepEqual([bad.ok, bad.error], [false, "HTTP 502"]);
    const sick = await probeHttp(
      { url: "https://x", expectJson: { healthy: true } },
      { timeoutMs: 1000, fetchImpl: answer(200, { healthy: false }) },
    );
    assert.deepEqual([sick.ok, sick.error], [false, "unexpected answer"]);
  });

  it("names a timeout", async () => {
    const timeout = async () => {
      throw Object.assign(new Error("aborted"), { name: "TimeoutError" });
    };
    const result = await probeHttp({ url: "https://x" }, { timeoutMs: 1, fetchImpl: timeout });
    assert.deepEqual([result.ok, result.status, result.error], [false, null, "timeout"]);
  });

  it("refuses a check type nobody wrote", () => {
    assert.throws(() => probe({ id: "x", check: { type: "ftp" } }, {}), /Unknown check type/);
  });
});

describe("probeWebSocket", () => {
  let server;
  let port;
  before(async () => {
    server = http.createServer((req, res) => {
      res.writeHead(req.url === "/ws" ? 401 : 502);
      res.end();
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    port = server.address().port;
  });
  after(() => server.close());

  const options = () => ({ timeoutMs: 2000, requestImpl: (opts) => http.request({ ...opts, host: "127.0.0.1", port }) });

  it("passes when the server answers the handshake, even with 401", async () => {
    const result = await probeWebSocket({ url: "ws://localhost/ws", expectStatus: [101, 401] }, options());
    assert.deepEqual([result.ok, result.status], [true, 401]);
  });

  it("fails when the proxy answers for a dead server", async () => {
    const result = await probeWebSocket({ url: "ws://localhost/gone", expectStatus: [101, 401] }, options());
    assert.deepEqual([result.ok, result.status, result.error], [false, 502, "HTTP 502"]);
  });
});
