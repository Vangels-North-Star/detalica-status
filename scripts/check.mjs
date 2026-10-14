import { join } from "node:path";

import { probe } from "../src/probe.mjs";
import { emptyHistory, record } from "../src/history.mjs";
import { enabledServices } from "../src/status.mjs";
import { option, readJson, writeJson } from "../src/files.mjs";

// Checks every enabled service once and adds the results to the history.
const dataDir = option("data", "data");
const historyPath = join(dataDir, "history.json");

const catalogue = await readJson("services.json");
let history = await readJson(historyPath, emptyHistory());

const services = enabledServices(catalogue);
const results = await Promise.all(services.map((s) => probe(s, { timeoutMs: catalogue.timeoutMs })));

services.forEach((service, i) => {
  history = record(history, service.id, results[i], { slowMs: catalogue.slowMs });
  const r = results[i];
  console.log(`${service.id.padEnd(10)} ${r.ok ? "ok  " : "FAIL"} ${String(r.ms).padStart(5)} ms ${r.error ?? ""}`);
});

await writeJson(historyPath, history);
