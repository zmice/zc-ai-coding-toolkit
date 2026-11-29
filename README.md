# zc AI Coding Toolkit

[![npm version](https://img.shields.io/npm/v/@zmice/zc)](https://www.npmjs.com/package/@zmice/zc)
[![license](https://img.shields.io/github/license/zmice/zc-ai-coding-toolkit)](LICENSE)
[![qwen extension](https://img.shields.io/badge/Qwen-extension_repo-blue)](https://github.com/zmice/zc-qwen-extension)
[![platforms](https://img.shields.io/badge/platforms-Codex%20%7C%20Claude%20%7C%20OpenCode%20%7C%20Qwen%20%7C%20QoderCN-2ea44f)](#支持的平台)

面向 AI 编码工作流的开源工具包。

它把一套可治理的 `commands / skills / agents` 内容系统、统一入口 CLI `zc`、以及不同 AI 平台的原生安装适配收在一个仓库里。目标不是堆 prompt，而是把 **任务入口、固定 workflow、平台安装、更新与状态检查** 做成可维护、可发布、可扩展的产品。

插件当前重点维护 **Codex 和 ChatGPT**。下方快速安装步骤适用于 Codex。

当前对外主产品只有：

- `@zmice/zc`

如果你只想使用它，不需要理解整个 monorepo。

## 适合谁

- 想用统一 CLI 给 Codex、Claude Code、OpenCode、Qwen、Qoder CN 安装 AI 编码内容的人
- 想维护一套可治理的 AI workflow 内容，而不是零散 prompt 文件的人
- 想参考一个把内容层、CLI、平台适配和上游参考拆开的开源实现的人

## 三分钟上手

```bash
zc platform plugin codex --install
```

它会注册官方 Git marketplace 并安装 `zc-toolkit`。安装后启动新线程，从 `$zc-toolkit:start` 开始。

Codex 界面任务可以直接使用：

- `$zc-toolkit:ui`：构建、修复或重构生产级界面
- `$zc-toolkit:ui-ux-review`：基于设计契约、运行路径和渲染证据执行只读审查
- `$zc-toolkit:visual-refinement`：实验性页面设计与重塑流程，吸收 Unslop 的方向构建、九轮改造、素材方法与可选 snapshot/story 工具；0.13.0 起由 `start` 自动接入规划、实现和浏览器验收，覆盖新页与已有页
- `frontend-specialist`：随插件安装的原生 agent，负责在实现、审查和浏览器验证之间分流

已有安装请同时升级 CLI、Codex 插件和配套角色，然后在新会话中使用新版技能。具体步骤、验证结果和回退方式见 [0.14.0 发布说明](docs/releases/0.14.0.md)。

如果已经安装 `@zmice/zc`，也可以让 CLI 输出或执行同一条官方注册命令：

```bash
npm install -g @zmice/zc
zc platform plugin codex --git
zc platform plugin codex --register
zc platform plugin codex --status
zc platform plugin codex --upgrade
zc platform plugin codex --install --with-agents
zc platform plugin codex --status --with-agents
zc platform agents codex --global --sync --prune
zc platform agents codex --global --status
zc platform plugin codex --global --uninstall --plan
```

如果你想装到别的平台，使用 `zc platform install`：

- `claude`
- `opencode`
- `qwen`
- `qoder-cn`（默认通过官方 `qodercn plugins` 注册）

更完整的安装和更新说明见：

- [apps/cli/README.md](apps/cli/README.md)
- [docs/usage-guide.md](docs/usage-guide.md)

## 这个项目解决什么问题

`zc` 主要解决 4 件事：

- **统一入口**
  - 用一套 `zc platform / zc toolkit` 命令处理平台安装、状态、更新和内容查询
- **结构化内容**
  - 用 `commands / skills / agents` 维护 AI 工作流内容，而不是散乱 prompt
- **平台原生安装**
  - 不同平台按官方支持的目录或扩展模型安装，不硬套一套假插件系统
- **可更新、可诊断**
  - 安装后可查看位置、状态、更新、修复、卸载，而不是“写完文件就结束”

## 支持的平台

| 平台 | 入口文件 | Commands | Skills | Agents | Extension / Plugin | 统一入口适配 |
| --- | --- | --- | --- | --- | --- | --- |
| Codex | `AGENTS.md` | 同名 skill 承接 command | Yes | Plugin agents + zc-managed direct-install agents | Git marketplace plugin / zc-managed local bundle | `zc:start -> $zc-toolkit:start` / `$zc-start` |
| Claude Code | `CLAUDE.md` | Yes | - | Yes | - | `zc:start -> /zc-start` |
| OpenCode | `AGENTS.md` | Yes | Yes | Yes | - | `zc:start -> /zc-start` |
| Qwen | `QWEN.md` | Yes | Yes | Yes | Yes | `zc:start -> zc:start` |
| Qoder CN | - | Yes | Yes | Yes | `.qoder-plugin/plugin.json` | `zc:start -> /zc-toolkit:start` |

补充说明：

- Codex 推荐通过官方 Git marketplace 安装插件，插件 skill 用 `$zc-toolkit:start` 这类 namespace 限定入口
- Codex 传统直装通过 `$zc-*` skill 别名承接统一语义
- Codex 插件携带 `skills/` 和 `agents/`，command 由同名 skill 承接，保留 `zc:*` 语义；旧 slash / `source-command-*` 迁移入口不再分发，已有缓存需升级后核验；官方 marketplace 安装不需要额外修改用户 config
- Codex `--upgrade` 能把旧 Desktop / 本地 marketplace 安装事务式迁移到 Git marketplace，并清理会遮蔽 Git source 的旧 personal marketplace 条目；Windows npm `.cmd` shim 和 CRLF companion 文件由跨平台兼容层处理
- `--with-agents` 与 `zc platform agents codex` 负责 Codex 官方 standalone custom-agent TOML；需要逐角色固定 `model`、`model_reasoning_effort` 或 `sandbox_mode` 时必须保留这条配置面，前者用独立回执约束 status、升级和卸载
- Claude Code 和 OpenCode 通过 `/zc-*` 命令承接统一语义
- Qwen 通过 `zc:*` namespaced command 承接统一语义
- Qoder CN 通过标准 plugin bundle 承载统一语义，并由官方 `qodercn plugins` 注册到插件管理界面
- 这样做是为了避免和平台内置命令、社区插件或未来扩展冲突
- 更细的官方能力边界见 [docs/architecture/platform-capability-matrix.md](docs/architecture/platform-capability-matrix.md)

## 内容模型

这个仓库的内容不是一堆平铺文件，而是三层能力：

- `commands`
  - 任务入口和阶段入口
  - 例如：`start`、`product-analysis`、`spec`、`task-plan`、`build`、`quality-review`、`verify`
- `skills`
  - 完整 workflow 和专项方法
  - 例如：`sdd-tdd-workflow`、`debugging-and-error-recovery`、`documentation-and-adrs`
- `agents`
  - 常见协作角色模板
  - 例如：`architect`、`product-owner`、`code-reviewer`、`test-engineer`

当前固定 workflow 有 6 条：

- `product-analysis`
- `full-delivery`
- `bugfix`
- `review-closure`
- `docs-release`
- `investigation`

其中：

- `start` 是统一开始入口
- 它先做任务判型
- 再把任务引导到对应 workflow 的默认入口

完整内容清单见：

- [packages/toolkit/README.md](packages/toolkit/README.md)

## 常见操作

### 1. 看平台会装到哪里

```bash
zc platform where codex --global --json
zc platform where claude --global --json
zc platform where opencode --global --json
zc platform where qwen --global --json
zc platform where qoder-cn --global --json
```

### 2. 安装平台内容

```bash
zc platform install codex --global
zc platform install claude --global
zc platform install opencode --global
zc platform install qwen --global
zc platform install qoder-cn --global
```

### 3. 查看状态 / 更新 / 修复

```bash
zc platform status codex --global --json
zc platform update codex --global --plan --json
zc platform doctor codex --global --json
zc platform repair codex --global --plan --json
zc platform uninstall codex --global --plan --json
zc platform plugin codex --global --uninstall --plan
zc platform status qoder-cn --global --json
zc platform update qoder-cn --global --plan --json
zc platform repair qoder-cn --global --plan --json
zc platform uninstall qoder-cn --global --plan --json
```

Qwen 用户级安装默认会优先走官方扩展链：

- 安装源：`https://github.com/zmice/zc-qwen-extension.git`
- 安装方式：`qwen extensions install`
- 更新方式：`qwen extensions update zc-toolkit`

Qoder CN 用户级安装默认走官方插件链：

- 配置根：`~/.qoder-cn`，可由 `QODERCN_CONFIG_DIR` 覆盖
- 安装方式：`qodercn plugins validate` + `qodercn plugins install`
- 更新/修复：重新同步受管 bundle，并通过官方插件命令重新注册
- 卸载方式：`qodercn plugins uninstall zc-toolkit`
- 旧版迁移：全局安装会检测同级 `~/.qoder` 中的旧文件系统安装回执；官方插件注册成功后，仅清理回执拥有且未漂移的旧产物，保留其他 Qoder 数据
- 迁移预演：`zc platform install qoder-cn --global --plan --json`；旧产物有本地修改时默认保留，确认后可追加 `--force`

### 4. 查询内容

```bash
zc toolkit lint --json
zc toolkit search review
zc toolkit show command:start
zc toolkit recommend build
```

### 5. 隔离 Codex 子代理写入

Codex 原生子代理需要独立文件系统时，可以先预演，再在 OS 临时目录创建 worktree：

```bash
zc agent worktree prepare \
  --dir /path/to/repo \
  --run-id <run> \
  --task-id <task> \
  --json

zc agent worktree prepare ... --apply --json
zc agent worktree cleanup ... --agent-state completed --fan-in-collected --json
zc agent worktree cleanup ... --agent-state completed --fan-in-collected --apply --json
zc agent worktree recover ... --json
```

目录默认位于系统临时目录的 `zc-codex-worktrees/`，不写入仓库 `.worktrees/` 或 `$CODEX_HOME/worktrees`。prepare、cleanup、recover 都是 dry-run 优先；dirty source、未收集 fan-in、非终态 agent、receipt/branch/path 不匹配会阻止不安全操作。

Codex 插件内 `agents/*.md` 负责角色说明与插件侧发现，不承载逐角色会话配置。内容清单中的 `model`、`model_reasoning_effort` 和 `sandbox_mode` 只渲染到官方 standalone / companion TOML；需要明确档位时使用 `zc platform plugin codex --upgrade --with-agents`，并以 `--status --with-agents --json` 返回 `overallStatus=complete`、`agents.status=up-to-date` 且无 missing / drifted artifacts 为准。调度仍以 host 实际 capacity 和任务独立性为准，不使用固定的保守数量上限。

## 如果你在维护这个仓库

常用命令：

```bash
pnpm install
pnpm build
pnpm audit:context
pnpm verify:mvp
pnpm verify
pnpm --dir apps/cli test
pnpm --dir packages/toolkit test
```

仓库分层：

- `apps/cli`
  - `zc` 统一入口 CLI
- `packages/toolkit`
  - `commands / skills / agents` 的唯一事实源
- `packages/platform-*`
  - 平台表达和安装实现
- `references`
  - 上游参考登记、快照和审阅记录
- `docs`
  - 长期架构、发布和使用文档

维护入口：

- [CONTRIBUTING.md](CONTRIBUTING.md)
- [docs/README.md](docs/README.md)
- [docs/architecture/project-context.md](docs/architecture/project-context.md)

## 文档入口

如果你是普通使用者，优先看：

- [apps/cli/README.md](apps/cli/README.md)
- [docs/usage-guide.md](docs/usage-guide.md)

如果你是仓库维护者，再看：

- [packages/toolkit/README.md](packages/toolkit/README.md)
- [references/README.md](references/README.md)
- [docs/architecture/platform-capability-matrix.md](docs/architecture/platform-capability-matrix.md)
- [docs/release-guide.md](docs/release-guide.md)

## 参考项目与来源

这个仓库会参考公开项目和官方文档，但不会直接镜像或自动覆盖内容。

主要内容参考：

- [`addyosmani/agent-skills`](https://github.com/addyosmani/agent-skills)
- [`obra/superpowers`](https://github.com/obra/superpowers)
- [`affaan-m/everything-claude-code`](https://github.com/affaan-m/everything-claude-code)
- [`garrytan/gstack`](https://github.com/garrytan/gstack)
- [`multica-ai/andrej-karpathy-skills`](https://github.com/multica-ai/andrej-karpathy-skills)

CLI 和安装语义还参考：

- [`Yeachan-Heo/oh-my-codex`](https://github.com/Yeachan-Heo/oh-my-codex)
- Codex / Claude Code / OpenCode / Qwen / Qoder CN 官方文档

治理记录与上游登记清单见：

- [references/upstreams.yaml](references/upstreams.yaml)
- [references/README.md](references/README.md)

## 开发与验证

最低常用验证：

- 文档改动：`git diff --check`
- toolkit 内容改动：`zc toolkit lint --json` + 对应测试
- CLI 或平台逻辑改动：对应包测试 + `pnpm verify`
- 生成内容体量审计：`pnpm audit:context`
- 模拟插件技能发现目录预算：`node scripts/content-budget-audit.mjs --codex-plugin --description-chars 24 --catalog-budget-chars 8000 --json`
- 校验技能评测 fixtures：`pnpm eval:skills validate`；评测事件和结果约定见 [tests/skill-evals](tests/skill-evals/README.md)
- 核对源码预期、分发清单和宿主实际发现：`pnpm audit:distribution <evidence.json>`；采集契约见 [tests/skill-distribution](tests/skill-distribution/README.md)

技能评测支持 baseline/candidate 及可选 no-skill 对照。`controlledSkills` 可限定被测技能，保留三组一致的宿主背景技能；默认入口只导入和判定事件。另提供显式启用的 Windows `pnpm eval:review` 真实 Codex 对照配方，使用隔离 home 和测试仓库；范围、登录副本处理与结果边界见 [评测说明](tests/skill-evals/README.md)。分发审计只证明身份集合一致，不能代替模型加载或行为验收。

验证门禁分层：

- `pnpm verify:mvp`：发布态 smoke，覆盖构建、核心平台生成/安装和发布包可用性
- `pnpm verify`：全量本地门禁，覆盖 workspace 包 lint/test/build/generate
- `pnpm release:check`：发布门禁，叠加 changeset、全量验证和允许的 dirty path 检查

## 中文化

- 默认优先中文输出
- 命令名、参数名、文件名、JSON 键、平台产物名保持原样
- 详细规则见 [docs/architecture/chinese-localization.md](docs/architecture/chinese-localization.md)

## 贡献

欢迎 issue、讨论和 PR。

贡献前先看：

- [CONTRIBUTING.md](CONTRIBUTING.md)

## License

- [MIT](LICENSE)
- 第三方材料与随产物分发的许可证声明见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)
