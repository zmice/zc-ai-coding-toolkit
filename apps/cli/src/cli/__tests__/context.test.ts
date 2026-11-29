import { mkdir, mkdtemp, readFile, realpath, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createProgram } from "../index.js";

const developmentPath = ".codex/context/development.md";

async function runCli(args: string[]): Promise<{ stdout: string; stderr: string }> {
  const stdoutLines: string[] = [];
  const stderrLines: string[] = [];

  const logSpy = vi.spyOn(console, "log").mockImplementation((...parts: unknown[]) => {
    stdoutLines.push(parts.map(String).join(" "));
  });
  const errorSpy = vi.spyOn(console, "error").mockImplementation((...parts: unknown[]) => {
    stderrLines.push(parts.map(String).join(" "));
  });

  try {
    await createProgram().parseAsync(args, { from: "user" });
  } finally {
    logSpy.mockRestore();
    errorSpy.mockRestore();
  }

  return {
    stdout: stdoutLines.join("\n"),
    stderr: stderrLines.join("\n"),
  };
}

async function createTempProject(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "zc-context-test-"));
  await writeFile(join(root, "README.md"), "# Context test\n\nA compact project used to verify context generation.\n", "utf8");
  await writeFile(
    join(root, "package.json"),
    JSON.stringify({
      name: "context-test",
      description: "Context generation fixture",
      scripts: {
        test: "vitest run",
        build: "tsc",
      },
    }),
    "utf8",
  );
  await writeFile(join(root, "pnpm-lock.yaml"), "lockfileVersion: '9.0'\n", "utf8");
  await mkdir(join(root, "apps", "api"), { recursive: true });
  await writeFile(
    join(root, "apps", "api", "package.json"),
    JSON.stringify({
      name: "@context-test/api",
      description: "API module",
      scripts: {
        test: "vitest run",
      },
    }),
    "utf8",
  );
  await mkdir(join(root, "docs", "adr"), { recursive: true });
  await writeFile(join(root, "docs", "README.md"), "# Docs\n", "utf8");
  return root;
}

describe("context CLI", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    process.exitCode = undefined;
  });

  it("prints a dry-run context init plan without writing files", async () => {
    const root = await createTempProject();

    const result = await runCli(["context", "init", "--dir", root, "--json"]);
    const payload = JSON.parse(result.stdout) as {
      dryRun: boolean;
      artifacts: Array<{ relativePath: string; action: string }>;
    };

    expect(result.stderr).toBe("");
    expect(payload.dryRun).toBe(true);
    expect(payload.artifacts.map((artifact) => artifact.relativePath)).toContain("AGENTS.md");
    expect(payload.artifacts.map((artifact) => artifact.relativePath)).toContain(".codex/context/project.md");
    expect(payload.artifacts.map((artifact) => artifact.relativePath)).toContain(".codex/context/docs.md");
    expect(payload.artifacts.map((artifact) => artifact.relativePath)).toContain(developmentPath);
    await expect(stat(join(root, developmentPath))).rejects.toMatchObject({ code: "ENOENT" });
    await expect(readFile(join(root, ".codex/context/project.md"), "utf8")).rejects.toThrow();
  });

  it("does not report generated or missing files as evidence for an empty project", async () => {
    const root = await mkdtemp(join(tmpdir(), "zc-context-empty-"));

    const result = await runCli(["context", "init", "--dir", root, "--json"]);
    const payload = JSON.parse(result.stdout) as {
      artifacts: Array<{ relativePath: string; content: string }>;
    };
    const manifest = JSON.parse(
      payload.artifacts.find((artifact) => artifact.relativePath === ".codex/context/manifest.json")?.content ?? "{}",
    ) as { sourcePaths?: string[] };
    const projectContext = payload.artifacts.find(
      (artifact) => artifact.relativePath === ".codex/context/project.md",
    )?.content ?? "";

    expect(result.stderr).toBe("");
    expect(manifest.sourcePaths).toEqual([]);
    expect(projectContext).toContain("未记录可验证的源码或项目说明文件");
    expect(projectContext).not.toContain("`package.json`");
    const commands = payload.artifacts.find((artifact) => artifact.relativePath === ".codex/context/commands.md")!.content;
    expect(commands).not.toMatch(/apps\/cli|packages\/toolkit|pnpm verify/u);
  });

  it("writes managed project context files and preserves existing AGENTS.md content", async () => {
    const root = await createTempProject();
    await writeFile(join(root, "AGENTS.md"), "# Existing Rules\n\n- Keep me.\n", "utf8");

    const result = await runCli(["context", "init", "--dir", root, "--write", "--json"]);
    const payload = JSON.parse(result.stdout) as {
      dryRun: boolean;
      summary: { creates: number; updates: number; conflicts: number };
    };

    expect(result.stderr).toBe("");
    expect(payload.dryRun).toBe(false);
    expect(payload.summary.conflicts).toBe(0);
    expect(payload.summary.creates).toBeGreaterThan(0);
    expect(payload.summary.updates).toBe(1);

    const agents = await readFile(join(root, "AGENTS.md"), "utf8");
    expect(agents).toContain("# Existing Rules");
    expect(agents).toContain("<!-- zc-context:init:start -->");
    expect(agents).toContain("`.codex/context/project.md`");
    expect(agents).toContain(developmentPath);
    const development = await readFile(join(root, developmentPath), "utf8");
    expect(development.trim().length).toBeGreaterThan(0);

    const projectContext = await readFile(join(root, ".codex/context/project.md"), "utf8");
    expect(projectContext).toContain("<!-- zc-context:managed -->");
    expect(projectContext).toContain("context-test Project Context");
    expect(projectContext).toContain("Context generation fixture");
    expect(projectContext).toContain("`apps/api`：package: `@context-test/api`");
    expect(projectContext).toContain("## 证据来源");

    const commandsContext = await readFile(join(root, ".codex/context/commands.md"), "utf8");
    expect(commandsContext).toContain("`pnpm test`: `vitest run`");
    expect(commandsContext).not.toMatch(/apps\/cli|packages\/toolkit/u);

    const docsContext = await readFile(join(root, ".codex/context/docs.md"), "utf8");
    expect(docsContext).toContain("Documentation Index");
    expect(docsContext).toContain("docs_required: no | context-only | decision-note | architecture-doc | release-doc");
    expect(docsContext).toContain("`README.md`");
  });

  it("indexes sibling Java and Web modules and the Web module's declared test script", async () => {
    const root = await mkdtemp(join(tmpdir(), "zc-context-mixed-"));
    await mkdir(join(root, "service"));
    await mkdir(join(root, "web"));
    await mkdir(join(root, "docs/contracts"), { recursive: true });
    await writeFile(join(root, "service/pom.xml"), "<project><artifactId>orders</artifactId></project>\n");
    await writeFile(join(root, "web/package.json"), JSON.stringify({
      name: "@demo/web",
      scripts: { "test:unit": "vitest run src/orders" },
    }));

    const result = await runCli(["context", "init", "--dir", root, "--write", "--json"]);
    expect(result.stderr).toBe("");
    const project = await readFile(join(root, ".codex/context/project.md"), "utf8");
    expect(project).toContain("`service/pom.xml`");
    expect(project).toContain("`web/package.json`");
    const docs = await readFile(join(root, ".codex/context/docs.md"), "utf8");
    expect(docs).toContain("`docs/contracts`");
    const modules = await readFile(join(root, ".codex/context/modules/README.md"), "utf8");
    expect(modules).toContain("`service`");
    expect(modules).toContain("`web`");
    const commands = await readFile(join(root, ".codex/context/commands.md"), "utf8");
    expect(commands).toMatch(/`web`[^\n]*`test:unit`/u);
    expect(commands).not.toMatch(/apps\/cli|packages\/toolkit|pnpm verify|mvnw|gradlew/u);
  });

  it("does not create the legacy .zc directory during context init", async () => {
    const root = await createTempProject();

    await runCli(["context", "init", "--dir", root, "--write", "--json"]);

    await expect(stat(join(root, ".zc"))).rejects.toThrow();
  });

  it("keeps a second run unchanged when context files are already current", async () => {
    const root = await createTempProject();

    await runCli(["context", "init", "--dir", root, "--write", "--json"]);
    const result = await runCli(["context", "init", "--dir", root, "--json"]);
    const payload = JSON.parse(result.stdout) as {
      summary: { creates: number; updates: number; unchanged: number; conflicts: number };
    };

    expect(result.stderr).toBe("");
    expect(payload.summary).toEqual({
      creates: 0,
      updates: 0,
      unchanged: 7,
      conflicts: 0,
    });
  });

  it("context update refreshes managed files using the same write boundary", async () => {
    const root = await createTempProject();

    await runCli(["context", "init", "--dir", root, "--write", "--json"]);
    await writeFile(
      join(root, "package.json"),
      JSON.stringify({
        name: "context-test",
        scripts: {
          test: "vitest run",
          build: "tsc",
          check: "tsc --noEmit",
        },
      }),
      "utf8",
    );

    const result = await runCli(["context", "update", "--dir", root, "--write", "--json"]);
    const payload = JSON.parse(result.stdout) as {
      mode: string;
      dryRun: boolean;
      summary: { updates: number; conflicts: number };
    };
    const commandsContext = await readFile(join(root, ".codex/context/commands.md"), "utf8");

    expect(result.stderr).toBe("");
    expect(payload.mode).toBe("update");
    expect(payload.dryRun).toBe(false);
    expect(payload.summary.updates).toBeGreaterThan(0);
    expect(payload.summary.conflicts).toBe(0);
    expect(commandsContext).toContain("`pnpm check`: `tsc --noEmit`");
  });

  it("preserves pre-existing development guidance and subsequent edits during forced updates", async () => {
    const root = await createTempProject();
    const path = join(root, developmentPath);
    const initial = "# 团队约定\r\n\r\n优先运行订单模块测试。\r\n";
    await mkdir(join(root, ".codex/context"), { recursive: true });
    await writeFile(path, initial);

    const init = await runCli(["context", "init", "--dir", root, "--write", "--json"]);
    expect(init.stderr).toBe("");
    expect(JSON.parse(init.stdout).summary.conflicts).toBe(0);
    expect(await readFile(path, "utf8")).toBe(initial);

    const edited = initial + "运行集成测试前启动本地数据库。";
    await writeFile(path, edited);
    const doctor = await runCli(["context", "doctor", "--dir", root, "--json"]);
    expect(JSON.parse(doctor.stdout)).toMatchObject({ status: "fresh", issues: [] });
    const update = await runCli(["context", "update", "--dir", root, "--force", "--write", "--json"]);
    expect(update.stderr).toBe("");
    expect(JSON.parse(update.stdout).summary).toMatchObject({ unchanged: 7, updates: 0, conflicts: 0 });
    expect(await readFile(path, "utf8")).toBe(edited);
  });

  it("upgrades a six-file project context and keeps the next update idempotent", async () => {
    const root = await createTempProject();
    const previousPaths = ["AGENTS.md", ".codex/context/project.md", ".codex/context/commands.md",
      ".codex/context/modules/README.md", ".codex/context/docs.md", ".codex/context/manifest.json"];
    await mkdir(join(root, ".codex/context/modules"), { recursive: true });
    await writeFile(join(root, "AGENTS.md"), "# Existing\n\n<!-- zc-context:init:start -->\nOld index\n<!-- zc-context:init:end -->\n");
    for (const relativePath of previousPaths.slice(1, -1)) {
      await writeFile(join(root, relativePath), "<!-- zc-context:managed -->\nOld index\n");
    }
    const initializedAt = "2026-06-12T00:00:00.000Z";
    await writeFile(join(root, ".codex/context/manifest.json"), JSON.stringify({
      version: 1, generator: "zc context init", initializedAt, generatedAt: initializedAt, artifacts: previousPaths,
    }));

    const update = await runCli(["context", "update", "--dir", root, "--write", "--json"]);
    expect(update.stderr).toBe("");
    expect(JSON.parse(update.stdout)).toMatchObject({ initializedAt, summary: { creates: 1, conflicts: 0 } });
    expect(await readFile(join(root, "AGENTS.md"), "utf8")).toContain(developmentPath);
    expect((await readFile(join(root, developmentPath), "utf8")).trim().length).toBeGreaterThan(0);
    const repeat = await runCli(["context", "update", "--dir", root, "--json"]);
    expect(JSON.parse(repeat.stdout).summary).toEqual({ unchanged: 7, creates: 0, updates: 0, conflicts: 0 });
  });

  it("context doctor reports fresh context without writing files", async () => {
    const root = await createTempProject();

    await runCli(["context", "init", "--dir", root, "--write", "--json"]);
    const result = await runCli(["context", "doctor", "--dir", root, "--json"]);
    const payload = JSON.parse(result.stdout) as {
      status: string;
      summary: { unchanged: number; creates: number; updates: number; conflicts: number };
      issues: unknown[];
    };

    expect(result.stderr).toBe("");
    expect(payload.status).toBe("fresh");
    expect(payload.summary).toEqual({
      creates: 0,
      updates: 0,
      unchanged: 7,
      conflicts: 0,
    });
    expect(payload.issues).toEqual([]);
    expect(process.exitCode).toBeUndefined();
  });

  it("context doctor exits non-zero when context is missing", async () => {
    const root = await createTempProject();

    const result = await runCli(["context", "doctor", "--dir", root, "--json"]);
    const payload = JSON.parse(result.stdout) as {
      status: string;
      summary: { creates: number };
      issues: Array<{ kind: string; relativePath: string }>;
    };

    expect(result.stderr).toBe("");
    expect(payload.status).toBe("missing");
    expect(payload.summary.creates).toBeGreaterThan(0);
    expect(payload.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "missing", relativePath: ".codex/context/project.md" }),
      ]),
    );
    expect(process.exitCode).toBe(1);
    await expect(readFile(join(root, ".codex/context/project.md"), "utf8")).rejects.toThrow();
  });

  it("refreshes generatedAt only when detected context inputs change", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-12T00:00:00.000Z"));
    const root = await createTempProject();

    await runCli(["context", "init", "--dir", root, "--write", "--json"]);
    const firstManifest = JSON.parse(
      await readFile(join(root, ".codex/context/manifest.json"), "utf8"),
    ) as { initializedAt: string; generatedAt: string };

    vi.setSystemTime(new Date("2026-06-12T01:00:00.000Z"));
    const unchangedResult = await runCli(["context", "init", "--dir", root, "--json"]);
    const unchangedPayload = JSON.parse(unchangedResult.stdout) as {
      initializedAt: string;
      generatedAt: string;
      summary: { unchanged: number; updates: number };
    };

    await writeFile(
      join(root, "package.json"),
      JSON.stringify({
        name: "context-test",
        scripts: {
          test: "vitest run",
          build: "tsc",
          lint: "eslint .",
        },
      }),
      "utf8",
    );

    vi.setSystemTime(new Date("2026-06-12T02:00:00.000Z"));
    const refreshedResult = await runCli(["context", "init", "--dir", root, "--json"]);
    const refreshedPayload = JSON.parse(refreshedResult.stdout) as {
      initializedAt: string;
      generatedAt: string;
      summary: { updates: number };
      artifacts: Array<{ relativePath: string; content: string }>;
    };
    const commands = refreshedPayload.artifacts.find((artifact) => artifact.relativePath === ".codex/context/commands.md")?.content ?? "";

    expect(firstManifest).toMatchObject({
      initializedAt: "2026-06-12T00:00:00.000Z",
      generatedAt: "2026-06-12T00:00:00.000Z",
    });
    expect(unchangedPayload.initializedAt).toBe("2026-06-12T00:00:00.000Z");
    expect(unchangedPayload.generatedAt).toBe("2026-06-12T00:00:00.000Z");
    expect(unchangedPayload.summary).toMatchObject({ unchanged: 7, updates: 0 });
    expect(refreshedPayload.initializedAt).toBe("2026-06-12T00:00:00.000Z");
    expect(refreshedPayload.generatedAt).toBe("2026-06-12T02:00:00.000Z");
    expect(refreshedPayload.summary.updates).toBeGreaterThan(0);
    expect(commands).toContain("`pnpm lint`: `eslint .`");
    expect(commands).toContain("Last refreshed at 2026-06-12T02:00:00.000Z.");
  });

  it("resolves the nearest project root when invoked from a subdirectory", async () => {
    const root = await createTempProject();
    const nested = join(root, "src", "feature");
    await mkdir(nested, { recursive: true });
    const originalCwd = process.cwd();

    try {
      process.chdir(nested);
      const result = await runCli(["context", "init", "--json"]);
      const payload = JSON.parse(result.stdout) as { root: string };

      expect(await realpath(payload.root)).toBe(await realpath(root));
    } finally {
      process.chdir(originalCwd);
    }
  });

  it("reports unmanaged context file conflicts without overwriting them", async () => {
    const root = await createTempProject();
    await mkdir(join(root, ".codex/context"), { recursive: true });
    await writeFile(join(root, ".codex/context/project.md"), "# Human notes\n", "utf8");

    const result = await runCli(["context", "init", "--dir", root, "--write", "--json"]);
    const payload = JSON.parse(result.stdout) as {
      summary: { conflicts: number };
      artifacts: Array<{ relativePath: string; action: string }>;
    };

    expect(result.stderr).toContain("存在未受管的上下文文件冲突");
    expect(process.exitCode).toBe(1);
    expect(payload.summary.conflicts).toBe(1);
    expect(payload.artifacts.find((artifact) => artifact.relativePath === ".codex/context/project.md")?.action).toBe("conflict");
    await expect(readFile(join(root, ".codex/context/manifest.json"), "utf8")).rejects.toThrow();
  });
});
