/**
 * spec-drift guard.
 *
 * Verifies that the committed src/generated/commands.ts is exactly what
 * the codegen produces from the currently-installed @zoodata/sdk's spec
 * snapshot. If hermes-service ships a new public endpoint, the SDK's
 * snapshot updates, sdk-bump.yml regenerates this file, and this test
 * pins the freshness on every CI run.
 *
 * Failure mode "stale generated/" forces a follow-up `pnpm codegen`
 * commit before merge.
 */
import { describe, it, expect } from "vitest";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { render } from "../scripts/codegen/render";

describe("codegen freshness", () => {
  it("committed src/generated/commands.ts matches re-rendered output", async () => {
    const specPath = join(
      process.cwd(),
      "node_modules/@zoodata/sdk/openapi/openapi.v2.json",
    );
    const spec = JSON.parse(await readFile(specPath, "utf8"));
    const fresh = render(spec);

    const committedPath = join(process.cwd(), "src/generated/commands.ts");
    const committed = await readFile(committedPath, "utf8");

    if (fresh !== committed) {
      const hint =
        "src/generated/commands.ts is out of sync with the @zoodata/sdk spec.\n" +
        "Run: pnpm codegen  and commit the diff.";
      expect.fail(hint);
    }
  });
});
