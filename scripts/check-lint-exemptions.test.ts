import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  addedExemptions,
  exemptions,
  stripJsonComments,
} from "./check-lint-exemptions";

const sizeList = (files: string[]) => ({
  overrides: [{ files, rules: { "max-lines-per-function": "off" } }],
});

describe("addedExemptions", () => {
  it("passes when the list is unchanged", () => {
    expect(addedExemptions(sizeList(["a.ts"]), sizeList(["a.ts"]))).toEqual([]);
  });

  it("passes when the list shrinks", () => {
    expect(
      addedExemptions(sizeList(["a.ts", "b.ts"]), sizeList(["a.ts"]))
    ).toEqual([]);
  });

  it("reports a file added to a list", () => {
    expect(
      addedExemptions(sizeList(["a.ts"]), sizeList(["a.ts", "b.ts"]))
    ).toEqual(["max-lines-per-function: b.ts"]);
  });

  it("reports a file swapped for another, as a split that moved the exemption does", () => {
    expect(
      addedExemptions(sizeList(["route.tsx"]), sizeList(["lesson-full.tsx"]))
    ).toEqual(["max-lines-per-function: lesson-full.tsx"]);
  });

  it("reports a new override that turns a rule off", () => {
    const after = {
      overrides: [{ files: ["c.ts"], rules: { "max-depth": ["off"] } }],
    };
    expect(addedExemptions({}, after)).toEqual(["max-depth: c.ts"]);
  });

  it("ignores overrides that tighten a rule", () => {
    const after = {
      overrides: [{ files: ["c.ts"], rules: { "max-depth": "error" } }],
    };
    expect(addedExemptions({}, after)).toEqual([]);
  });
});

describe("exemptions", () => {
  it("counts a numeric 0 as off", () => {
    const config = {
      overrides: [{ files: ["a.ts"], rules: { "max-params": 0 } }],
    };
    expect([...exemptions(config)]).toEqual(["max-params: a.ts"]);
  });
});

describe("stripJsonComments", () => {
  it("keeps slashes inside strings and drops comments", () => {
    const text = `{
      // a comment
      "url": "https://example.com/*x*/", /* block */ "n": 1
    }`;
    expect(JSON.parse(stripJsonComments(text))).toEqual({
      url: "https://example.com/*x*/",
      n: 1,
    });
  });

  it("parses the repository's own .oxlintrc.json", () => {
    const text = readFileSync(
      new URL("../.oxlintrc.json", import.meta.url),
      "utf8"
    );
    expect(() => JSON.parse(stripJsonComments(text))).not.toThrow();
  });
});
