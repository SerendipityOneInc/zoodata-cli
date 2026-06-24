#!/usr/bin/env tsx
/**
 * Orchestrator: read OpenAPI spec from the linked @zoodata/sdk package,
 * walk it, classify each path, emit src/generated/commands.ts.
 */
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";

import { render } from "./codegen/render";

const DEFAULT_SPEC = resolve(
  process.cwd(),
  "node_modules/@zoodata/sdk/openapi/openapi.v2.json",
);
const DEFAULT_OUT = resolve(process.cwd(), "src/generated/commands.ts");

async function main(): Promise<void> {
  const specPath = process.env.ZOODATA_SPEC_PATH
    ? resolve(process.env.ZOODATA_SPEC_PATH)
    : DEFAULT_SPEC;
  const outPath = process.env.ZOODATA_CODEGEN_OUT
    ? resolve(process.env.ZOODATA_CODEGEN_OUT)
    : DEFAULT_OUT;

  const raw = await readFile(specPath, "utf8");
  const spec = JSON.parse(raw);

  const source = render(spec);
  await mkdir(dirname(outPath), { recursive: true });
  await writeFile(outPath, source, "utf8");
  console.log(`codegen: wrote ${outPath} (${source.length} bytes)`);
}

main().catch((err) => {
  console.error("codegen failed:", err);
  process.exit(1);
});
