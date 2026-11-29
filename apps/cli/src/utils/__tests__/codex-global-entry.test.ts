import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { inspectCodexGlobalEntry, repairCodexGlobalEntry } from "../codex-global-entry.js";

const template = await readFile(new URL("./fixtures/codex-global-entry-v050.md", import.meta.url), "utf8");
describe("legacy global AGENTS.md", () => {
  let root: string;
  let legacy: string;
  let entry: string;
  const active = { version: "0.13.1", path: "/marketplaces/plugins/zc-toolkit", enabled: true };
  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), "zc-global-entry-"));
    entry = join(root, "AGENTS.md");
    legacy = join(root, "legacy");
    await mkdir(join(legacy, ".codex-plugin"), { recursive: true });
    await writeFile(join(legacy, ".codex-plugin", "plugin.json"), JSON.stringify({ name: "zc-toolkit", version: "0.5.0" }));
  });
  afterEach(async () => { await rm(root, { recursive: true, force: true }); });

  it("previews, migrates mixed user text, retains exact backup and is idempotent", async () => {
    const original = "\uFEFF用户前言\r\n" + template.replace(/\r?\n/gu, "\r\n")
      .replace("## 推荐开始方式", "用户的 `$debug` 例子\r\n\r\n## 推荐开始方式") + "\r\n# 用户自己的规则\r\n原样保留。";
    await writeFile(entry, original);
    const plan = await repairCodexGlobalEntry(root, legacy, active, true);
    expect(plan).toMatchObject({ changed: false, globalEntry: { state: "legacy", targetPath: legacy, targetVersion: "0.5.0", drift: true, repairable: true } });
    expect(await readFile(entry, "utf8")).toBe(original);
    expect(await readdir(root)).toHaveLength(2);
    const applied = await repairCodexGlobalEntry(root, legacy, active, false);
    expect(applied).toMatchObject({ changed: true, globalEntry: { state: "host-discovery", targetVersion: "0.13.1", drift: false } });
    expect(await readFile(applied.backupPath!, "utf8")).toBe(original);
    const migrated = await readFile(entry, "utf8");
    expect(migrated).toContain("用户的 `$debug` 例子\r\n\r\n## 推荐开始方式");
    expect(migrated.startsWith("\uFEFF用户前言\r\n")).toBe(true);
    expect(migrated.endsWith("\r\n# 用户自己的规则\r\n原样保留。")).toBe(true);
    expect(migrated).toContain("- `zc:debug` -> `$zc-toolkit:debug`");
    expect(migrated).not.toContain("~/.codex/plugins/zc-toolkit");
    expect(await repairCodexGlobalEntry(root, legacy, active, false)).toMatchObject({ changed: false, backupPath: null });
    expect(await readdir(root)).toHaveLength(3);
  });

  it("preserves edited and quoted templates and reports unknown evidence", async () => {
    for (const sample of [template.replace("- 需求还模糊：", "- 自定义："), "```md\n" + template + "\n```"]) {
      await writeFile(entry, sample);
      expect(await repairCodexGlobalEntry(root, legacy, active, false)).toMatchObject({
        changed: false, globalEntry: { state: "unknown", drift: null, repairable: false },
      });
      expect(await readFile(entry, "utf8")).toBe(sample);
    }
    await writeFile(entry, template);
    expect(await inspectCodexGlobalEntry(root, legacy, { ...active, path: null })).toMatchObject({ state: "legacy", drift: null, repairable: false });
  });

  it("retains a concurrent edit made while migration waits for the target lock", async () => {
    await writeFile(entry, template);
    const lock = join(root, ".zc-codex-config.lock");
    await mkdir(lock);
    const attempt = repairCodexGlobalEntry(root, legacy, active, false);
    // The lock forces migration to acquire its write slot after this edit.
    await new Promise((done) => setTimeout(done, 150));
    await writeFile(entry, template + "\n并发写入");
    await rm(lock, { recursive: true });
    await expect(attempt).rejects.toThrow("并发修改");
    expect(await readFile(entry, "utf8")).toBe(template + "\n并发写入");
  });
});
