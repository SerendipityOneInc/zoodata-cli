/**
 * Output formatter. v1 supports JSON (pretty + compact). NDJSON and
 * table layouts are deferred to Phase 2.
 */
export type OutputFormat = "json" | "compact";

export interface OutputOptions {
  format?: OutputFormat;
}

const SUPPORTED: ReadonlySet<OutputFormat> = new Set<OutputFormat>(["json", "compact"]);

export function formatOutput(data: unknown, options: OutputOptions = {}): string {
  const fmt = options.format ?? "json";
  if (!SUPPORTED.has(fmt)) {
    throw new Error(`unsupported output format: ${fmt}`);
  }
  if (fmt === "compact") {
    return `${JSON.stringify(data)}\n`;
  }
  return `${JSON.stringify(data, null, 2)}\n`;
}
