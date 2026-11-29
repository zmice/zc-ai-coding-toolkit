import { randomUUID } from "node:crypto";
import { link, lstat, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { withCodexTargetLock } from "./codex-agent-config-transaction.js";

const title = "# Codex zc-toolkit 插件入口";
const marker = "这是 `zc-toolkit` Codex 插件的薄入口文件。";
const legacyPrefix = "~/.codex/plugins/zc-toolkit";
const legacyIntro = "它负责保留插件安装后的全局 / 项目级默认规则，并把统一 `zc:*` 语义映射到插件内 skill。详细方法不写在这里，完整内容都在 `" + legacyPrefix + "/skills/<skill>/SKILL.md`。";
const currentIntro = "按当前 Codex 会话发现的插件技能路径读取 SKILL.md。入口使用 `$zc-toolkit:start`，其他技能使用 `$zc-toolkit:<skill>`。";
const legacyDetail = "- 插件 skills：`" + legacyPrefix + "/skills/<command-or-skill>/SKILL.md`";
const currentDetail = "- 插件 skills：从当前会话的可用技能清单查找 `zc-toolkit:<skill>` 对应的 SKILL.md。";
const commands = "api build careful ci commit context-init ctx-health debug doc freeze guard idea learn migrate onboard perf plan-review product-analysis qa quality-review retro sdd-tdd secure ship simplify spec start task-plan ui verify".split(" ");
const recommendations = [
  "- 不确定从哪开始：`$start`", "- 需求还模糊：`$product-analysis`", "- 完整交付主流程：`$sdd-tdd`",
  "- 修 bug：`$debug`", "- 代码审查和反馈收敛：`$quality-review`", "- 文档或发布说明：`$doc`",
  "- 陌生项目先摸底：`$onboard` 或 `$ctx-health`",
];

// Require the ordered signatures from the historical generator. Extra lines are user-owned.
// Only exact known lines in the matched entry receive edits.
const signatures: Array<string | RegExp> = [
  title, marker, legacyIntro, "## 全局规则", "- 默认先判断任务属于哪条 workflow，再决定入口",
  "- 不确定入口时，先用 `$start`", "- 中文优先，命令名、参数名、文件名、JSON 键和平台产物名保持原样",
  "- 证据先于断言，完成前必须给出实际验证结果", "- 不做超出任务边界的顺手修改",
  "- 多 agent 触发以 `agent_opportunity.dispatch_now` 为准；为 `yes` 时必须真实派发可用 Codex custom agents，或说明平台能力不足并降级",
  "- 写入型 agent 必须有文件所有权、loop budget 和 fan-in 验证", "## 统一命令语义到插件 skill 的映射",
  ...commands.map((name) => `- \`zc:${name}\` -> \`$${name}\``),
  "## 推荐开始方式", ...recommendations, "## 详细内容在哪里", legacyDetail,
  "- custom agents：`~/.codex/agents/zc-<agent>.toml`", "- Codex agent role 注册：`~/.codex/config.toml` 的 `[agents.*]` 配置",
  "- 当前入口文件：`~/.codex/AGENTS.md`", "## 已安装能力", "此安装当前包含：",
  /^- 清单来源：`[^`\r\n]+[\\/]@zmice[\\/]zc[\\/]vendor[\\/]packages[\\/]toolkit[\\/]src[\\/]content`$/u,
  "- 匹配到的资产：77", "- command-alias skills：30 个", "- skills：38 个", "- custom agents：9 个",
];

function migratedLine(value: string): string {
  if (value === legacyIntro) return currentIntro;
  if (value === legacyDetail) return currentDetail;
  if (value === "## 已安装能力") return "## 旧入口生成记录";
  if (value === "此安装当前包含：") return "以下数字来自旧入口生成时的清单。当前能力以宿主发现结果为准。";
  return value.replace(/`\$([a-z-]+)`/gu, "`$zc-toolkit:$1`");
}

function matchEntry(input: string, migrated: boolean): string | null {
  const lines = input.match(/[^\r\n]*(?:\r\n|\n|$)/gu) ?? [];
  if (lines.join("") !== input) return null;
  const values = lines.map((line) => line.replace(/[\r\n]+$/u, ""));
  values[0] = values[0]!.replace(/^\uFEFF/u, "");
  const start = values.indexOf(title);
  if (start < 0 || values.lastIndexOf(title) !== start) return null;
  // A quoted example of the whole historical entry is not a generated instruction block.
  if (values.slice(0, start).some((line) => /^ {0,3}(?:`{3,}|~{3,})|<!--/u.test(line))) return null;
  let cursor = start;
  for (const signature of signatures) {
    const expected = migrated && typeof signature === "string" ? migratedLine(signature) : signature;
    while (cursor < values.length && !(typeof expected === "string" ? values[cursor] === expected : expected.test(values[cursor]!))) {
      // An intervening document or code fence makes the rest of the template ambiguous.
      if (/^(?:# | {0,3}(?:`{3,}|~{3,}))|<!--/u.test(values[cursor]!)) return null;
      cursor++;
    }
    if (cursor === values.length) return null;
    const value = values[cursor]!;
    if (!migrated) lines[cursor] = lines[cursor]!.replace(value, () => migratedLine(value));
    cursor++;
  }
  return lines.join("");
}

export interface ActiveEntryPlugin {
  version: string | null;
  path: string | null;
  enabled: boolean | "unknown";
}

type State = "missing" | "unmanaged" | "unknown" | "legacy" | "host-discovery";
export interface GlobalEntryStatus {
  path: string;
  state: State;
  drift: boolean | null;
  targetPath: string | null;
  targetVersion: string | null;
  repairable: boolean;
}

async function readRegular(path: string) {
  const info = await lstat(path);
  if (!info.isFile() || info.size > 1024 * 1024) throw new Error(`无法安全读取入口文件：${path}`);
  const bytes = await readFile(path);
  const content = bytes.toString("utf8");
  if (!Buffer.from(content).equals(bytes)) throw new Error(`入口文件编码无法确认：${path}`);
  return { content, mode: info.mode };
}

async function inspect(root: string, legacyRoot: string, active: ActiveEntryPlugin) {
  const path = join(root, "AGENTS.md");
  const status: GlobalEntryStatus = { path, state: "unknown", drift: null, targetPath: null, targetVersion: null, repairable: false };
  let snapshot;
  try {
    snapshot = await readRegular(path);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") status.state = "missing";
    return { status };
  }
  const { content } = snapshot;
  if (!content.includes("zc-toolkit") && !content.includes("zc:")) {
    status.state = "unmanaged";
    return { status };
  }
  if (!content.includes(legacyPrefix) && matchEntry(content, true) !== null) {
    status.state = "host-discovery";
    if (active.enabled === true && active.version && active.path) {
      status.drift = false;
      status.targetPath = active.path;
      status.targetVersion = active.version;
    }
    return { status };
  }
  if (!content.includes(legacyPrefix)) return { status };
  status.targetPath = legacyRoot;
  try {
    const manifest = JSON.parse(await readFile(join(legacyRoot, ".codex-plugin", "plugin.json"), "utf8"));
    if (manifest?.name === "zc-toolkit" && typeof manifest.version === "string") status.targetVersion = manifest.version;
  } catch { /* The entry can outlive its old installation. */ }
  const replacement = matchEntry(content, false);
  if (replacement === null) return { status };
  status.state = "legacy";
  if (active.enabled === true && active.path && active.version) {
    const differentPath = relative(active.path, legacyRoot) !== "";
    status.drift = differentPath || (status.targetVersion ? active.version !== status.targetVersion : null);
    status.repairable = differentPath;
  }
  return { status, snapshot, replacement };
}

export async function inspectCodexGlobalEntry(root: string, legacyRoot: string, active: ActiveEntryPlugin) {
  return (await inspect(root, legacyRoot, active)).status;
}

export async function repairCodexGlobalEntry(root: string, legacyRoot: string, active: ActiveEntryPlugin, plan: boolean) {
  const initial = await inspect(root, legacyRoot, active);
  if (plan || !initial.status.repairable) return { globalEntry: initial.status, changed: false, backupPath: null };
  const path = initial.status.path;
  const snapshot = initial.snapshot!;
  const replacement = initial.replacement!;
  return withCodexTargetLock(root, async () => {
    const id = randomUUID();
    const staged = join(root, `.zc-entry-${id}.tmp`);
    const backupPath = join(root, `AGENTS.md.zc-backup-${id}`);
    await writeFile(staged, replacement, { flag: "wx", mode: snapshot.mode });
    try {
      if ((await readRegular(path)).content !== snapshot.content) throw new Error("入口已被并发修改，请重新预览。");
      await rename(path, backupPath);
      try {
        if ((await readRegular(backupPath)).content !== snapshot.content) throw new Error("入口已被并发修改。");
        // link publishes only if no editor has recreated AGENTS.md in the meantime.
        await link(staged, path);
      } catch (error) {
        try { await link(backupPath, path); } catch { /* Never overwrite a concurrent editor. */ }
        throw new Error(`入口迁移未完成，原文件保存在 ${backupPath}。 ${String(error)}`);
      }
    } finally {
      await unlink(staged);
    }
    return { globalEntry: await inspectCodexGlobalEntry(root, legacyRoot, active), changed: true, backupPath };
  });
}
