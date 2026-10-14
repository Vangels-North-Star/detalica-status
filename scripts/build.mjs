import { join } from "node:path";

import { renderPage } from "../src/page.mjs";
import { emptyHistory } from "../src/history.mjs";
import { buildStatus, validateIncidents } from "../src/status.mjs";
import { option, readJson, writeJson, writeText } from "../src/files.mjs";

// Builds the site: status.json for the apps, and the page in Macedonian
// (index.html) and English (en/index.html).
const dataDir = option("data", "data");
const outDir = option("out", "site");

const catalogue = await readJson("services.json");
const history = await readJson(join(dataDir, "history.json"), emptyHistory());
const { incidents, errors } = validateIncidents(await readJson("incidents.json"), catalogue);
if (errors.length) {
  console.error(`incidents.json has ${errors.length} problem(s):\n- ${errors.join("\n- ")}`);
  process.exit(1);
}

const status = buildStatus({ catalogue, history, incidents, now: Date.now() });

await writeJson(join(outDir, "status.json"), status);
await writeText(join(outDir, "index.html"), renderPage({ status, history, lang: "mk", otherHref: "en/" }));
await writeText(join(outDir, "en", "index.html"), renderPage({ status, history, lang: "en", otherHref: "../" }));
await writeText(join(outDir, ".nojekyll"), "");
console.log(`Built ${outDir}: overall ${status.overall}, ${status.incidents.filter((i) => i.status === "open").length} open incident(s)`);
