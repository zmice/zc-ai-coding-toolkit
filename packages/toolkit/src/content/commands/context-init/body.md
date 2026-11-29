初始化 Codex 项目上下文索引，让项目根入口保持薄、稳定、可维护，并把详细项目事实放进按需读取的 `.codex/context/`。

## 何时使用

- 新项目第一次接入 zc-toolkit / Codex。
- 已有项目上下文不足，AI 经常需要重复摸底。
- 项目结构、验证命令、模块边界或根入口规则发生变化。
- 多 agent 或长任务开始前，需要先给 agent 准备稳定的最小上下文包。

不要把所有 skill、全部源码或临时探索记录塞进 `AGENTS.md`。项目根入口只放长期规则、路由和上下文索引。

## 默认命令

```bash
zc context init --plan
zc context init --write
zc context init --write --dir <project-root>
zc context doctor --json
zc context update --write
```

当前 CLI 默认是 dry-run；即使不写 `--plan`，也只输出将创建/更新的文件。只有 `--write` 才写入。

- `context init`：首次建立项目上下文，默认只输出计划。
- `context update`：刷新已有上下文，默认只输出计划，`--write` 才写入。
- `context doctor`：只读检查缺失、过期和冲突，发现问题时返回非零 exit code。

## 产物结构

```text
AGENTS.md
.codex/context/project.md
.codex/context/commands.md
.codex/context/development.md
.codex/context/modules/README.md
.codex/context/docs.md
.codex/context/manifest.json
```

- `AGENTS.md`：项目根薄入口。只追加或替换 `zc-context:init` managed block，不覆盖用户已有内容。
- `.codex/context/project.md`：项目级上下文地图，包括读取顺序、项目事实、目录入口和维护触发器。
- `.codex/context/commands.md`：常用命令、测试和验证选择。
- `.codex/context/development.md`：由项目维护的开发约定。首次生成提供填写入口，后续刷新保留人工或 AI 写入的内容。已有规范、模块任务或对接文档在这里链接到原文。
- `.codex/context/modules/README.md`：模块入口索引，帮助 AI 按任务渐进式读取。
- `.codex/context/docs.md`：长期文档索引和文档维护 gate。
- `.codex/context/manifest.json`：生成时间、产物列表、维护触发器和 provenance。

## 初始化项目开发约定

1. 从项目规则、模块 README、代表性实现及其测试、构建脚本和 CI 取证。选一个实际模块，沿入口找到接口实现、调用方和验证命令。记录适用模块与来源路径；遇到示例冲突时核对配置或列为待确认。
2. 查明以下四项在本项目如何执行。在写入模式下，把核实的结论当场补入已有对应文档；缺少合适位置时写入 `.codex/context/development.md`。只计划时列出拟写内容、目标路径和依据。自动生成的索引只作导航。

| 项目约定 | 需要落下的具体内容 |
| --- | --- |
| 代码注释与接口在线文档 | 从代表性代码确定字段的业务含义、类与方法的职责、关键实现的原因和请求接口说明应写在哪里。记录一个简洁示例。后端已有在线文档时，定位生成用的注解或 schema、查看入口及校验方式；接口、请求和响应字段变更须同步说明，核对生成结果。 |
| 模块任务进度与对接 | 定位模块已有任务清单、看板或计划，约定在哪里更新当前状态、验证结果、阻塞和下一步。定位调用方使用的对接文档，明确谁调用、输入输出、错误及兼容约定在哪里维护。共享模块可共用一个入口。 |
| 开发切片 | 用已核对的模块举例，将一个可验收行为映射到所属模块、改动边界和验收条件。跨模块时标出依赖与契约，按依赖顺序实施和验收。 |
| 分层测试 | 写出可从指定目录执行的单元测试和模块测试命令，从受影响单元开始，完成模块切片后运行模块测试。标明何时扩大到全量测试，例如修改共享契约、影响多个模块或项目发布门禁要求。 |

若缺少任务进度载体，在模块实际开工时按项目文档布局建立最小任务记录，并将位置写入开发约定。没有接口的模块可注明不适用。尚未找到的测试命令、在线地址或文档生成能力标为待确认，已核实项标上来源，不把示例当作项目事实。

## 主动维护规则

每次开始模块任务先读对应约定和当前进度。切片验收后在任务原处更新状态和实际测试结果；若被阻塞，记录失败或未执行项和下一步。接口与调用方式变化时，同步更新注释、契约来源和对接入口。模块、命令或约定变化时，同一任务内修订对应项目文档并刷新受影响的索引。

以下变化需要主动核对上下文。写入任务中直接更新受影响的项目资料并复查；只读任务列出待更新的文件和依据。

- 新增、删除或移动模块目录。
- `package.json` scripts、验证命令、安装方式或平台入口发生变化。
- README、docs、ADR、发布说明等长期文档入口发生变化。
- 根 `AGENTS.md` 路由、项目约定或冻结边界变化。
- 子代理报告 `NEEDS_CONTEXT`、上下文过旧、路径不存在或命令漂移。
- 长会话进入新阶段，需要把探索结论提升为稳定项目事实。

主动维护不等于自动写入用户级配置、跨项目记忆或跨机器同步。那些属于持久化行为，必须单独说明影响并获得授权。

## 子代理维护模式

长任务或多 agent 任务中，优先把上下文维护交给 `agent:context-steward`，避免打断主流程：

1. context steward 审计 `AGENTS.md`、`.codex/context/**`、package scripts、README 和模块入口。
2. 运行 `zc context doctor --json` 判断 `fresh / missing / stale / conflict`。
3. 需要刷新时运行 `zc context update --plan --json` 获取候选变更和 provenance。
4. 如果候选变更只涉及 `.codex/context/**` 和 `AGENTS.md` 的 `zc-context:init` managed block，context steward 可直接执行 `zc context update --write --json`。
5. 返回 `Context stewardship` 报告，说明 `fresh / stale / missing / conflict / updated`、实际写入文件、命令输出和风险。
6. 只有出现同文件冲突、来源不明、需要修改用户手写规则或越过项目上下文边界时，才停在 fan-in 等主线程决策。

如果当前平台没有可用子代理，则主线程按同一边界执行 dry-run 或 scoped_write，并在继续主流程前只保留必要结论。

## 上下文装载策略

1. 先读根 `AGENTS.md`，拿长期规则和上下文索引。
2. 读取 `.codex/context/project.md`，确认项目边界和读取顺序。
3. 开发任务先读 `.codex/context/development.md` 及其所指的当前模块文档，按需读取命令、模块或长期文档索引。
4. 最后只读取本次要改的源码、测试、配置和错误输出。

如果上下文项没有 provenance、来源不明或疑似过期，要显式说明并优先刷新，不要把旧结论当事实。

## 安全边界

- 不覆盖用户手写 `AGENTS.md` 内容；只维护受标记保护的 managed block。
- 不默认写用户级 `~/.codex` 配置。
- 不把临时 worklog、agent transcript 或未验证推断写入长期上下文。
- 不承诺其他平台也支持同样命令；这一版只按 Codex 项目上下文处理。

## 验证

完成前至少给出：

- `zc context init --dir <project-root> --json` 的 dry-run 结果，或 `--write --json` 的写入结果。
- `zc context doctor --dir <project-root> --json` 的健康检查结果。
- 抽查一个实际模块，报告规范和进度记录路径、对接入口及适用测试命令。区分已执行结果、仅核实命令和待确认项；只计划时报告拟落点。
- `git diff --check`。
- 如果改了 CLI：运行对应 `apps/cli` 测试。
