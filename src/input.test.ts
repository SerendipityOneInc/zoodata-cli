/**
 * Failing tests for the CLI input parser.
 *
 * Contract:
 *  - resolveBody({ bodyArg, flagOverrides }): returns the final request body.
 *    - `@file.json`         -> read + parse JSON file
 *    - `-`                  -> read + parse JSON from stdin
 *    - `'{"k": "v"}'`       -> parse literal as JSON
 *    - undefined            -> empty object
 *    - + flagOverrides      -> shallow merge, flags win
 *  - detectMissingQuotes(positionals): if commander received multiple
 *    positional arguments and the command only expects one, surface a
 *    friendly "did you forget quotes?" error.
 */
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";

import { resolveBody, detectMissingQuotes, MissingQuotesError } from "./input";

let workDir = "";

beforeEach(async () => {
  workDir = await mkdtemp(join(tmpdir(), "zoodata-input-"));
});

afterEach(async () => {
  await rm(workDir, { recursive: true, force: true });
});

describe("resolveBody — no body arg", () => {
  it("returns {} when no bodyArg and no flagOverrides", async () => {
    const body = await resolveBody({});
    expect(body).toEqual({});
  });

  it("returns flagOverrides when no bodyArg given", async () => {
    const body = await resolveBody({ flagOverrides: { keyword: "x", pageSize: 10 } });
    expect(body).toEqual({ keyword: "x", pageSize: 10 });
  });
});

describe("resolveBody — @file.json", () => {
  it("reads + parses JSON from @<path>", async () => {
    const filePath = join(workDir, "query.json");
    await writeFile(filePath, JSON.stringify({ keyword: "from_file", priceMin: 20 }), "utf8");
    const body = await resolveBody({ bodyArg: `@${filePath}` });
    expect(body).toEqual({ keyword: "from_file", priceMin: 20 });
  });

  it("flagOverrides win over @file fields (shallow merge)", async () => {
    const filePath = join(workDir, "query.json");
    await writeFile(
      filePath,
      JSON.stringify({ keyword: "from_file", priceMin: 20 }),
      "utf8",
    );
    const body = await resolveBody({
      bodyArg: `@${filePath}`,
      flagOverrides: { priceMin: 50, pageSize: 25 },
    });
    expect(body).toEqual({ keyword: "from_file", priceMin: 50, pageSize: 25 });
  });

  it("missing file raises a recognisable error", async () => {
    await expect(
      resolveBody({ bodyArg: `@${workDir}/does-not-exist.json` }),
    ).rejects.toThrow(/not found|ENOENT/i);
  });

  it("malformed JSON raises a recognisable error", async () => {
    const filePath = join(workDir, "broken.json");
    await writeFile(filePath, "not json", "utf8");
    await expect(resolveBody({ bodyArg: `@${filePath}` })).rejects.toThrow(/JSON/i);
  });
});

describe("resolveBody — - (stdin)", () => {
  it("reads + parses JSON from a stdin-like stream", async () => {
    const stdin = Readable.from(['{"keyword"', ':"from_stdin"', "}"]);
    const body = await resolveBody({
      bodyArg: "-",
      stdin: stdin as unknown as NodeJS.ReadableStream,
    });
    expect(body).toEqual({ keyword: "from_stdin" });
  });
});

describe("resolveBody — JSON literal", () => {
  it("parses a JSON literal string", async () => {
    const body = await resolveBody({ bodyArg: '{"keyword":"literal","n":3}' });
    expect(body).toEqual({ keyword: "literal", n: 3 });
  });

  it("literal + flagOverrides merges, flags win", async () => {
    const body = await resolveBody({
      bodyArg: '{"keyword":"lit","priceMin":10}',
      flagOverrides: { priceMin: 50 },
    });
    expect(body).toEqual({ keyword: "lit", priceMin: 50 });
  });
});

describe("detectMissingQuotes — friendly shell-quoting errors", () => {
  it("throws MissingQuotesError when extras follow the one-arg command", () => {
    expect(() =>
      detectMissingQuotes({
        command: "search",
        accepted: 1,
        positionals: ["wireless", "earbuds"],
      }),
    ).toThrow(MissingQuotesError);
  });

  it("error message points the user at the right quoted form", () => {
    try {
      detectMissingQuotes({
        command: "search",
        accepted: 1,
        positionals: ["wireless", "earbuds"],
      });
      throw new Error("expected to throw");
    } catch (e) {
      expect((e as MissingQuotesError).message).toContain(`zoodata search "wireless earbuds"`);
    }
  });

  it("does not throw when positional count matches the command's arity", () => {
    expect(() =>
      detectMissingQuotes({
        command: "search",
        accepted: 1,
        positionals: ["wireless earbuds"],
      }),
    ).not.toThrow();
  });

  it("does not throw when extras are deliberately allowed (variadic)", () => {
    expect(() =>
      detectMissingQuotes({
        command: "crawl",
        accepted: Infinity,
        positionals: ["a", "b", "c"],
      }),
    ).not.toThrow();
  });
});
