/**
 * CLI configuration: profile management + API-key resolution.
 *
 * On-disk shape (default location ~/.config/zoodata/config.json):
 *
 * {
 *   "activeProfile": "default",
 *   "profiles": {
 *     "default": { "apiKey": "hms_xxx", "baseUrl": "https://api.zoodata.ai" },
 *     "staging": { "apiKey": "hms_yyy" }
 *   }
 * }
 *
 * The file is written with mode 0o600 so other Unix users on the box
 * cannot read the saved API key.
 */
import { readFile, writeFile, mkdir, chmod } from "node:fs/promises";
import { dirname } from "node:path";

const ENV_VAR = "ZOODATA_API_KEY";
const DEFAULT_PROFILE_NAME = "default";

export interface Profile {
  apiKey: string;
  baseUrl?: string;
}

export interface ZooDataConfig {
  activeProfile: string;
  profiles: Record<string, Profile | undefined>;
}

export async function readConfig(configPath: string): Promise<ZooDataConfig | null> {
  let raw: string;
  try {
    raw = await readFile(configPath, "utf8");
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw err;
  }
  try {
    return JSON.parse(raw) as ZooDataConfig;
  } catch {
    throw new Error(`zoodata config: invalid JSON at ${configPath}`);
  }
}

export async function writeConfig(configPath: string, config: ZooDataConfig): Promise<void> {
  await mkdir(dirname(configPath), { recursive: true });
  const json = JSON.stringify(config, null, 2) + "\n";
  await writeFile(configPath, json, { encoding: "utf8", mode: 0o600 });
  // Belt-and-suspenders: chmod even if writeFile's mode hint was ignored
  // (older Node + some platforms drop the hint on overwrite).
  await chmod(configPath, 0o600);
}

export interface ResolveApiKeyOptions {
  cliFlag?: string;
  configPath: string;
  profileName?: string;
}

export async function resolveApiKey(opts: ResolveApiKeyOptions): Promise<string | null> {
  if (opts.cliFlag && opts.cliFlag.length > 0) {
    return opts.cliFlag;
  }
  const envValue = process.env[ENV_VAR];
  if (envValue && envValue.length > 0) {
    return envValue;
  }
  const config = await readConfig(opts.configPath);
  if (!config) return null;
  const profileName = opts.profileName ?? config.activeProfile ?? DEFAULT_PROFILE_NAME;
  const profile = config.profiles[profileName];
  return profile?.apiKey ?? null;
}
