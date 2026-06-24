/**
 * CLI request-body resolution + shell-quoting friendly errors.
 *
 * Three input modes for `--body`:
 *   @file.json     read + parse JSON file
 *   -              read + parse JSON from stdin
 *   {"k":"v"}      parse the argument as a JSON literal
 *
 * `flagOverrides` shallow-merges on top of the body (flag wins). Designed
 * so a user can store a template at @query.json and only override the
 * 1-2 fields that change per invocation.
 *
 * detectMissingQuotes catches the common shell mistake of forgetting to
 * quote a multi-word value — instead of silently sending the first word
 * to the API, we error out with a suggested rewrite.
 */
import { readFile } from "node:fs/promises";

export interface ResolveBodyOptions {
  bodyArg?: string;
  flagOverrides?: Record<string, unknown>;
  stdin?: NodeJS.ReadableStream;
}

export async function resolveBody(opts: ResolveBodyOptions): Promise<Record<string, unknown>> {
  const base = await readBase(opts);
  if (!opts.flagOverrides) return base;
  return { ...base, ...opts.flagOverrides };
}

async function readBase(opts: ResolveBodyOptions): Promise<Record<string, unknown>> {
  const arg = opts.bodyArg;
  if (!arg) return {};

  if (arg === "-") {
    const text = await drainStream(opts.stdin ?? process.stdin);
    return parseJsonStrict(text, "<stdin>");
  }
  if (arg.startsWith("@")) {
    const path = arg.slice(1);
    let raw: string;
    try {
      raw = await readFile(path, "utf8");
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      if (code === "ENOENT") {
        throw new Error(`--body: file not found: ${path}`, { cause: err });
      }
      throw err;
    }
    return parseJsonStrict(raw, path);
  }
  return parseJsonStrict(arg, "<argument>");
}

function parseJsonStrict(raw: string, source: string): Record<string, unknown> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    const reason = (err as Error).message;
    throw new Error(`--body: invalid JSON from ${source}: ${reason}`, { cause: err });
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error(`--body: expected a JSON object from ${source}, got ${typeof parsed}`);
  }
  return parsed as Record<string, unknown>;
}

async function drainStream(stream: NodeJS.ReadableStream): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

export class MissingQuotesError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MissingQuotesError";
  }
}

export interface QuoteCheckOptions {
  command: string;
  accepted: number; // Infinity = variadic, do not check
  positionals: string[];
}

export function detectMissingQuotes(opts: QuoteCheckOptions): void {
  if (!Number.isFinite(opts.accepted)) return;
  if (opts.positionals.length <= opts.accepted) return;

  const joined = opts.positionals.join(" ");
  const suggested = `zoodata ${opts.command} "${joined}"`;
  throw new MissingQuotesError(
    `unexpected extra positional argument(s) after '${opts.positionals[0]}'.\n` +
      `Did you forget to quote a multi-word value? Try:\n` +
      `  ${suggested}`,
  );
}
