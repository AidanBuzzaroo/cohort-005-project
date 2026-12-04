// Fails when a commit adds a file to an `.oxlintrc.json` override that turns
// a rule off. The size-limit lists there are a record of files that were
// already too big; they may shrink, never grow. Runs from lint-staged when
// `.oxlintrc.json` is staged, comparing the staged copy against HEAD.
// Usage: tsx scripts/check-lint-exemptions.ts

import { execFileSync } from "node:child_process";

type Override = { files?: string[]; rules?: Record<string, unknown> };
type OxlintConfig = { overrides?: Override[] };

const CONFIG = ".oxlintrc.json";

/** Drops `//` and `/* *\/` comments outside strings: .oxlintrc.json is JSONC. */
export function stripJsonComments(text: string): string {
  let out = "";
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (ch === '"') {
      const start = i;
      i++;
      while (i < text.length && text[i] !== '"') i += text[i] === "\\" ? 2 : 1;
      out += text.slice(start, ++i);
    } else if (ch === "/" && text[i + 1] === "/") {
      while (i < text.length && text[i] !== "\n") i++;
    } else if (ch === "/" && text[i + 1] === "*") {
      i = text.indexOf("*/", i + 2) + 2;
      if (i === 1) i = text.length;
    } else {
      out += ch;
      i++;
    }
  }
  return out;
}

const isOff = (setting: unknown): boolean => {
  const level = Array.isArray(setting) ? setting[0] : setting;
  return level === "off" || level === 0;
};

/** Every `rule → file` pair an override switches off. */
export function exemptions(config: OxlintConfig): Set<string> {
  const pairs = new Set<string>();
  for (const { files = [], rules = {} } of config.overrides ?? []) {
    for (const [rule, setting] of Object.entries(rules)) {
      if (!isOff(setting)) continue;
      for (const file of files) pairs.add(`${rule}: ${file}`);
    }
  }
  return pairs;
}

/** The exemptions `after` has that `before` did not. */
export function addedExemptions(
  before: OxlintConfig,
  after: OxlintConfig
): string[] {
  const old = exemptions(before);
  return [...exemptions(after)].filter((pair) => !old.has(pair));
}

const parse = (text: string): OxlintConfig =>
  JSON.parse(stripJsonComments(text)) as OxlintConfig;

const gitShow = (ref: string): string | null => {
  try {
    return execFileSync("git", ["show", ref], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
  } catch {
    return null;
  }
};

function main(): void {
  const head = gitShow(`HEAD:${CONFIG}`);
  const staged = gitShow(`:${CONFIG}`);
  if (head === null || staged === null) return;

  const added = addedExemptions(parse(head), parse(staged));
  if (added.length === 0) return;

  console.error(`This commit adds exemptions to ${CONFIG}:\n`);
  for (const pair of added) console.error(`  ${pair}`);
  console.error(`
The exemption lists record files that were already over a limit. They only
shrink. Bring the code under the rule instead: split the long function or
file along its seams, then commit again. When code on a list moves to a new
file, the moved code meets the rule in its new home.`);
  process.exit(1);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
