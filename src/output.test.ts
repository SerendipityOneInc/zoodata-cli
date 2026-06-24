/**
 * Failing tests for output formatting.
 *
 * v1 contract: format = "json" (pretty 2-space) | "compact" (single-line).
 * NDJSON / table left to Phase 2.
 */
import { describe, it, expect } from "vitest";
import { formatOutput, type OutputFormat } from "./output";

describe("formatOutput", () => {
  it("default format is pretty JSON (2-space indent + trailing newline)", () => {
    const out = formatOutput({ a: 1, b: { c: "x" } });
    expect(out).toBe(`{\n  "a": 1,\n  "b": {\n    "c": "x"\n  }\n}\n`);
  });

  it("compact format puts the whole payload on one line + trailing newline", () => {
    const out = formatOutput({ a: 1 }, { format: "compact" });
    expect(out).toBe(`{"a":1}\n`);
  });

  it("rejects unknown format values at the type level (runtime guard for JS callers)", () => {
    // JS-style call: cast to any to bypass TS for runtime check
    expect(() => formatOutput({}, { format: "table" as unknown as OutputFormat })).toThrow(
      /unsupported|unknown|format/i,
    );
  });

  it("handles arrays at the top level", () => {
    expect(formatOutput([1, 2])).toBe(`[\n  1,\n  2\n]\n`);
  });

  it("handles primitives at the top level (string, number, boolean, null)", () => {
    expect(formatOutput("hello")).toBe(`"hello"\n`);
    expect(formatOutput(42)).toBe(`42\n`);
    expect(formatOutput(true)).toBe(`true\n`);
    expect(formatOutput(null)).toBe(`null\n`);
  });
});
