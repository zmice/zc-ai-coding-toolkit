# @zmice/toolkit

`@zmice/toolkit` 是整个仓库的内容事实源。

它维护三类资产：

- `skills`
- `commands`
- `agents`

任何面向 AI 的内容改动，默认都应先落到这里，而不是平台包或根目录入口文件。

## 内容模型

每个资产目录使用：

- `meta.yaml`
- `body.md`
- 可选 `assets/`

关键治理字段包括：

- `tier`
- `audience`
- `stability`
- `source`
- `requires / suggests / conflicts_with / supersedes`

`requires` / `suggests` 是内容治理与推荐关系，不自动转换成宿主的技能预加载或允许列表。需要执行的 skill 须在角色正文写明适用条件，并在运行时确认可发现、读取；不可用时按角色正文的降级路径继续，记录缺少的能力和验证限制。

`tools` 的平台语义必须区分：Codex 不将其序列化成工具权限；现有 Qwen、Claude 和 Qoder CN adapter 将它显式输出为角色的 `tools` 允许列表，继续保留这一兼容行为。工具名以各宿主实际识别结果为准，允许列表也不替代 sandbox / approval。不能用它推断所有平台的有效权限，或为获得更多工具自动删除用户限制。

Codex 的 Markdown agent 与 companion TOML 都来自本内容源。`codex_agent` 保留角色沙箱元数据。派发时按任务、用户约束和宿主可用能力选择模型与推理强度，具体规则见[协作契约](src/content/skills/parallel-agent-dispatch/assets/references/agent-opportunity-contract.md)。

发现元数据分成两类：

- `aliases`：稳定、全局唯一、可被 `show` / `recommend` 精确解析的替代名称；每个资产最多 5 个，单项最多 64 字符
- `tags`：供 `toolkit search` 使用的短搜索词，不代表平台原生 skill 一定会自动触发；每个资产最多 8 个，单项最多 32 字符

两者都按 trim + lowercase 后去重。不要把完整句子、命令清单或所有生命周期词堆进 `tags`；当前 search 不做自然语言排名，结果仍按 manifest 稳定顺序返回。

## 渐进式披露规则

内容默认按三层组织：

- `meta.yaml.description`：只负责自动发现和触发条件，说明什么时候用，不复述完整流程。
- `body.md`：只保留当前阶段的 quick path、决策门、输出格式和验证要求。
- `assets/` 或专项 skill：承载长 checklist、模板、示例和平台细节，只有进入深挖阶段才读取。
- `assets/` 是内容源包装目录；平台生成时会把其子文件输出到主资产旁边并去掉 `assets/` 前缀。例如源文件 `assets/references/checklist.md` 在 `body.md` 中引用为 `references/checklist.md`。

`agents` 保持角色卡定位：说明职责、介入时机、关注点和交付物，不承载完整教程。决策型 skill / agent 的推荐结论应写成：

```text
Recommendation: <action> because <specific evidence, trade-off, and rejected alternative>.
```

不要用“更稳”“更好”“建议继续”替代可审查的依据。

## AI 资产维护门禁

改 `skills / commands / agents` 时，先按失败类型补最小 guidance，再验证它真的改善行为：

- 先描述失败基线：路由失败、越界写入、验证缺失、上下文过载、平台能力误判或输出不可消费
- guidance 只修对应失败类型，不把完整流程塞回 `description`、入口文件或角色卡
- 复杂 guidance 至少做一次 micro-test：用相同任务对比有无 guidance 时的首轮输出差异
- 部署前给出证据：`toolkit lint`、相关单测、必要的平台生成/安装 dry-run 或人工对照结论
- 平台安装和更新逻辑只放 adapter / CLI / marketplace 发布链，内容资产保持平台中立

## 内容清单

| 目录 | 在哪里查 | 维护什么 |
| --- | --- | --- |
| [commands](src/content/commands/) | 任务入口，如 `start`、`context-init`、`build` | 接收用户目标、选择当前阶段及专项技能 |
| [skills](src/content/skills/) | 方法与契约，如 `incremental-implementation`、`verification-before-completion` | 维护步骤、判断条件与验收证据；详细清单和脚本放在所属技能的 `assets/` |
| [agents](src/content/agents/) | 可派发角色，如 `code-reviewer`、`context-steward` | 限定工作范围、所有权和返回结果 |

从仓库根执行 `node apps/cli/dist/cli/index.js toolkit show command:build` 查看当前描述与治理关系。查同主题资产用 `toolkit search <关键词>`，查入口与衔接用 `toolkit recommend <id>`。

### 容易混淆的入口

| 用户要做的事 | 使用入口 | 需要进一步处理时 |
| --- | --- | --- |
| 不知道任务该怎么开始 | `start` 判断工作流 | 已知所需技能但不清楚宿主名称或路径时用 `using-agent-skills` |
| 探索点子、界定需求或写规格 | `idea` 探索候选方向，`product-analysis` 收敛范围和验收 | 有真实设计取舍用 `brainstorming-and-design`，方向已定且要正式规格用 `spec` |
| 熟悉项目、初始化或恢复上下文 | `onboard` 定位代码与验证入口，`context-init` 维护项目索引，`ctx-health` 整理当前会话 | 定量审计组件体量用 `context-budget-audit` |
| 评审方案、审查代码或验证结果 | `plan-review` 审规格或计划，`quality-review` 审变更，`verify` 核对完成证据 | 实现已有审查反馈用 `review-response-and-resolution` |
| 保护一次操作或特定路径 | `careful` 检查操作风险，`freeze` 限定写入路径，`guard` 同时使用两项约束 | 共同规则由 `safety-guardrails` 维护 |
| 组织提交或处置分支 | `commit` 处理暂存范围与消息 | 合入、留存、清理的判定由 `branch-finish-and-cleanup` 维护 |

同一主题可以有任务入口、专项技能和执行角色。入口链接到负责该规则的资产，平台调用语法由适配器给出；独立分发所需的许可证随各自附件保留。

## 命名模型

内容命名拆成三层：

- `source identity`
  - 对齐 upstream 原始对象
- `workspace identity`
  - 本仓库内部稳定 id
- `display title`
  - 面向用户展示的标题，当前默认中文优先

不要为了显示名去破坏 `source.origin_*` 与 upstream 的映射关系。

## 修改规则

- 内容源码只改 `src/content/`
- 不把平台产物回写成内容真相
- 内容改动默认配套更新治理字段和关系图
- 不要破坏 `source.upstream` 与 `references/upstreams.yaml` 的一致性

## 查询能力

当前 `zc toolkit` 支持：

- `lint`
- `show`
- `search`
- `recommend`

`<query>` 同时支持：

- 完整资产 ID，例如 `command:build`
- 唯一名称，例如 `build`

当前 `toolkit recommend` 已能返回：

- workflow family
- workflow role
- 推荐起始入口

## 内容层入口模型

当前统一任务开始入口在内容层，不在 CLI 层：

- `command:start`
- `command:product-analysis`

需要注意：

- `command:start` 是 canonical command，不是现成的 `zc start`
- `command:product-analysis` 是 `product-analysis` workflow 的默认入口
- `command:sdd-tdd` 只负责 `full-delivery` workflow

## 与其他层的关系

- `apps/cli` 读取 toolkit，但不拥有内容
- `packages/platform-*` 消费 toolkit 生成平台产物
- `references` 只做上游治理，不作为运行时内容真相

## 常用命令

```bash
pnpm --dir packages/toolkit test
pnpm --dir packages/toolkit build

node ../../apps/cli/dist/cli/index.js toolkit lint --json
node ../../apps/cli/dist/cli/index.js toolkit show <query>
node ../../apps/cli/dist/cli/index.js toolkit search <keyword>
node ../../apps/cli/dist/cli/index.js toolkit recommend <query>
```

## 进一步阅读

- [../../docs/architecture/toolkit-content-optimization.md](../../docs/architecture/toolkit-content-optimization.md)
- [../../docs/architecture/toolkit-naming-and-source-identity.md](../../docs/architecture/toolkit-naming-and-source-identity.md)
- [../../docs/architecture/workflow-entry-routing.md](../../docs/architecture/workflow-entry-routing.md)
