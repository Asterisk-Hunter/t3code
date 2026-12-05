#!/usr/bin/env node

import { spawnSync } from "node:child_process";
import { access, copyFile, mkdir, mkdtemp, rm } from "node:fs/promises";
import * as Path from "node:path";
import * as NodeOS from "node:os";
import { parseArgs } from "node:util";

const repoRoot = Path.resolve(import.meta.dirname, "..");
const { values } = parseArgs({
  options: {
    "freebuff-root": { type: "string" },
  },
  strict: true,
});

const freebuffRoot = Path.resolve(
  values["freebuff-root"] ??
    process.env.FREEBUFF_SOURCE_ROOT ??
    Path.join(repoRoot, "..", "freebuff"),
);
const sourceFiles = [
  { name: "freebuff.exe", path: Path.join(freebuffRoot, "cli", "bin", "freebuff.exe") },
  { name: "tree-sitter.wasm", path: Path.join(freebuffRoot, "cli", "bin", "tree-sitter.wasm") },
  { name: "LICENSE", path: Path.join(freebuffRoot, "LICENSE") },
  { name: "NOTICE", path: Path.join(freebuffRoot, "NOTICE") },
] as const;
const destination = Path.join(repoRoot, "apps", "desktop", "prod-resources", "freebuff");

async function verifyFreebuffAcp(binaryPath: string): Promise<void> {
  const smokeRoot = await mkdtemp(Path.join(NodeOS.tmpdir(), "t3-freebuff-acp-stage-"));
  const env = Object.fromEntries(
    Object.entries(process.env).filter(
      ([key]) => !key.startsWith("NEXT_PUBLIC_") && key !== "FREEBUFF_CONFIG_DIR",
    ),
  ) as NodeJS.ProcessEnv;
  env.FREEBUFF_MODE = "true";
  env.FREEBUFF_CONFIG_DIR = Path.join(smokeRoot, "config");

  try {
    const request = JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: 1,
        clientCapabilities: {},
        clientInfo: { name: "t3-stage-smoke", version: "1.0.0" },
      },
    });
    const result = spawnSync(binaryPath, ["--acp"], {
      cwd: repoRoot,
      env,
      encoding: "utf8",
      input: `${request}\n`,
      timeout: 15_000,
      windowsHide: true,
    });
    if (result.error) {
      throw new Error(`Freebuff ACP smoke test could not start: ${result.error.message}`);
    }
    if (result.status !== 0) {
      throw new Error(
        `Freebuff ACP smoke test failed (exit ${result.status}). Build with the official Freebuff public runtime configuration. ${result.stderr.trim()}`,
      );
    }

    const frames = result.stdout.trim().split(/\r?\n/);
    if (frames.length !== 1) {
      throw new Error("Freebuff ACP smoke test expected exactly one JSON-RPC response on stdout.");
    }
    const response = JSON.parse(frames[0]!) as {
      jsonrpc?: string;
      id?: number;
      error?: { message?: string };
    };
    if (
      response.jsonrpc !== "2.0" ||
      response.id !== 1 ||
      !response.error?.message?.includes("freebuff login")
    ) {
      throw new Error(
        "Freebuff ACP smoke test did not return the expected login-required response.",
      );
    }
  } finally {
    await rm(smokeRoot, { recursive: true, force: true });
  }
}

for (const file of sourceFiles) {
  try {
    await access(file.path);
  } catch {
    throw new Error(`Missing ${file.name} at ${file.path}. Build Freebuff first and retry.`);
  }
}

await verifyFreebuffAcp(sourceFiles[0].path);
await mkdir(destination, { recursive: true });
for (const file of sourceFiles) {
  await copyFile(file.path, Path.join(destination, file.name));
}

console.log(`Staged Freebuff CLI and Apache-2.0 notices at ${destination}`);
