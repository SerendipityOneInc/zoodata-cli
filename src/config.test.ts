/**
 * Failing tests for the CLI config / API-key resolution.
 *
 * Contract:
 *  - resolveApiKey() respects the precedence: --api-key flag >
 *    ZOODATA_API_KEY env > active profile in ~/.config/zoodata/config.json.
 *  - readConfig / writeConfig manage a JSON config file with multiple
 *    named profiles + an activeProfile pointer.
 *  - writeConfig sets the file mode to 0o600 (only the user can read the
 *    saved API key).
 */
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtemp, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  readConfig,
  writeConfig,
  resolveApiKey,
  type ZooDataConfig,
} from "./config";

let workDir = "";
let configPath = "";

beforeEach(async () => {
  workDir = await mkdtemp(join(tmpdir(), "zoodata-cfg-"));
  configPath = join(workDir, "config.json");
});

afterEach(async () => {
  await rm(workDir, { recursive: true, force: true });
});

describe("readConfig / writeConfig", () => {
  it("readConfig returns null when the file doesn't exist", async () => {
    const cfg = await readConfig(configPath);
    expect(cfg).toBeNull();
  });

  it("writeConfig + readConfig round-trip preserves the profile", async () => {
    const wrote: ZooDataConfig = {
      activeProfile: "default",
      profiles: {
        default: { apiKey: "hms_xxx", baseUrl: "https://api.zoodata.ai" },
      },
    };
    await writeConfig(configPath, wrote);
    const got = await readConfig(configPath);
    expect(got).toEqual(wrote);
  });

  // Windows stat exposes read-only status, not POSIX owner and group bits.
  it.skipIf(process.platform === "win32")("writeConfig sets the file mode to 0o600", async () => {
    await writeConfig(configPath, {
      activeProfile: "default",
      profiles: { default: { apiKey: "hms_secret" } },
    });
    const s = await stat(configPath);
    // Only the owner-read+write bits should be set (no group/other access).
    // Posix mode bits are in the lower 9 bits.
    expect(s.mode & 0o777).toBe(0o600);
  });

  it("writeConfig overwrites silently on second call", async () => {
    await writeConfig(configPath, {
      activeProfile: "default",
      profiles: { default: { apiKey: "first" } },
    });
    await writeConfig(configPath, {
      activeProfile: "default",
      profiles: { default: { apiKey: "second" } },
    });
    const got = await readConfig(configPath);
    expect(got!.profiles.default!.apiKey).toBe("second");
  });

  it("readConfig surfaces a malformed file as an error (not silent null)", async () => {
    await writeFile(configPath, "not json", "utf8");
    await expect(readConfig(configPath)).rejects.toThrow(/invalid|parse|json/i);
  });
});

describe("resolveApiKey — precedence", () => {
  const ENV_VAR = "ZOODATA_API_KEY";

  beforeEach(() => {
    delete process.env[ENV_VAR];
  });

  it("returns the cliFlag when provided (wins over env + config)", async () => {
    process.env[ENV_VAR] = "from_env";
    await writeConfig(configPath, {
      activeProfile: "default",
      profiles: { default: { apiKey: "from_config" } },
    });
    const key = await resolveApiKey({ cliFlag: "from_flag", configPath });
    expect(key).toBe("from_flag");
  });

  it("returns the env var when no flag is given", async () => {
    process.env[ENV_VAR] = "from_env";
    await writeConfig(configPath, {
      activeProfile: "default",
      profiles: { default: { apiKey: "from_config" } },
    });
    const key = await resolveApiKey({ configPath });
    expect(key).toBe("from_env");
  });

  it("returns the active profile's apiKey when no flag/env", async () => {
    await writeConfig(configPath, {
      activeProfile: "default",
      profiles: { default: { apiKey: "from_config" } },
    });
    const key = await resolveApiKey({ configPath });
    expect(key).toBe("from_config");
  });

  it("supports multiple profiles via the --profile selector", async () => {
    await writeConfig(configPath, {
      activeProfile: "default",
      profiles: {
        default: { apiKey: "default_key" },
        staging: { apiKey: "staging_key" },
      },
    });
    expect(await resolveApiKey({ configPath, profileName: "staging" })).toBe("staging_key");
    expect(await resolveApiKey({ configPath })).toBe("default_key");
  });

  it("returns null when none of cliFlag/env/config supply a key", async () => {
    const key = await resolveApiKey({ configPath });
    expect(key).toBeNull();
  });

  it("treats an empty-string flag as not provided (env wins)", async () => {
    process.env[ENV_VAR] = "from_env";
    const key = await resolveApiKey({ cliFlag: "", configPath });
    expect(key).toBe("from_env");
  });
});
