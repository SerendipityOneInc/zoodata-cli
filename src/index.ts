/**
 * `zoodata` CLI entry. Wires global flags + auth + delegates command
 * registration to the codegen output (src/generated/commands.ts).
 */
import { Command } from "commander";
import { homedir } from "node:os";
import { join } from "node:path";

import { ZooData } from "@zoodata/sdk";

import { resolveApiKey } from "./config";
import { MissingQuotesError } from "./input";
import { registerCommands } from "./generated/commands";

const VERSION = "0.1.0-alpha";
const DEFAULT_CONFIG = join(homedir(), ".config", "zoodata", "config.json");

interface GlobalFlags {
  apiKey?: string;
  profile?: string;
  configPath?: string;
  format?: string;
}

async function makeClient(flags: GlobalFlags): Promise<ZooData> {
  const apiKey = await resolveApiKey({
    configPath: flags.configPath ?? DEFAULT_CONFIG,
    ...(flags.apiKey !== undefined ? { cliFlag: flags.apiKey } : {}),
    ...(flags.profile !== undefined ? { profileName: flags.profile } : {}),
  });
  if (!apiKey) {
    throw new Error(
      `No API key found. Set ZOODATA_API_KEY, run 'zoodata --api-key <key> ...', ` +
        `or store one in ${DEFAULT_CONFIG}. Get a key at https://zoodata.ai/zh/api-keys`,
    );
  }
  return new ZooData({ apiKey });
}

function buildProgram(): Command {
  const program = new Command();

  program
    .name("zoodata")
    .description(
      "Query Amazon, TikTok, and the open web from your terminal. " +
        "For MCP-native agents, connect directly to https://api.zoodata.ai/mcp.",
    )
    .version(VERSION, "-v, --version")
    .option("--api-key <key>", "API key (overrides ZOODATA_API_KEY env + config file)")
    .option("--profile <name>", "config profile to use", "default")
    .option(
      "--config-path <path>",
      "path to the config file (default ~/.config/zoodata/config.json)",
    )
    .option("--format <json|compact>", "output format", "json");

  registerCommands(program, () => {
    const flags = program.opts<GlobalFlags>();
    return makeClient(flags);
  });

  return program;
}

async function main(): Promise<void> {
  const program = buildProgram();
  try {
    await program.parseAsync(process.argv);
  } catch (err) {
    if (err instanceof MissingQuotesError) {
      process.stderr.write(`zoodata: ${err.message}\n`);
      process.exit(2);
    }
    process.stderr.write(`zoodata: ${(err as Error).message}\n`);
    process.exit(1);
  }
}

main();
