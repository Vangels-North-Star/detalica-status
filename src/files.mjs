import { dirname } from "node:path";
import { mkdir, readFile, writeFile } from "node:fs/promises";

/** JSON in and out, so the two scripts read and write files one way. */

export const readJson = async (path, fallback) => {
  try {
    return JSON.parse(await readFile(path, "utf8"));
  } catch (err) {
    if (err?.code === "ENOENT" && fallback !== undefined) return fallback;
    throw new Error(`Could not read ${path}: ${err.message}`);
  }
};

export const writeText = async (path, text) => {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, text);
};

export const writeJson = (path, value) => writeText(path, `${JSON.stringify(value, null, 2)}\n`);

/** `--name value` from the command line, or the fallback. */
export const option = (name, fallback) => {
  const at = process.argv.indexOf(`--${name}`);
  return at > -1 && process.argv[at + 1] ? process.argv[at + 1] : fallback;
};
