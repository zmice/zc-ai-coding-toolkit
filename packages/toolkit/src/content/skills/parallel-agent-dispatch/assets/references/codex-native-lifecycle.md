# Codex Native Subagent Lifecycle

仅在当前平台是 Codex 且 host 暴露原生 collaboration tools 时读取。这里描述运行期映射，不把 host-owned thread lifecycle 搬进 standalone `zc` CLI。

官方边界：

- Codex 当前默认支持 subagent workflow，可由用户请求、`AGENTS.md` 或已激活 skill 触发
- 子代理继承 live parent sandbox / approval 边界；custom-agent TOML 提供角色默认值，不是越权通道
- 每个 agent 会增加 token 使用，但使用更快模型、最小上下文和并行独立工作通常能缩短墙钟时间
- `[agents]` 配置的是会话并发上限和默认档位；真实可用容量仍由当前 host、已运行线程和 live override 决定

依据：

- <https://learn.chatgpt.com/docs/agent-configuration/subagents>
- <https://learn.chatgpt.com/docs/config-file/config-reference>
- <https://learn.chatgpt.com/docs/environments/git-worktrees>

## 生命周期映射

1. 先用 `list_agents` 或当前 host 的等价状态面读取现有线程，不用静态数字猜容量。
2. 独立任务用 `spawn_agent`；任务必须给出 role、目标、只读/写入边界、所有权、loop budget 和返回格式。
3. 同一任务需要返工、补验证或 scoped re-review 时，优先用 `followup_task` 恢复原 owning thread，不新建重复 agent。
4. 只需补上下文且不应立即开始新一轮时，用 `send_message` 注入具体缺口；不要用它假装任务已经重新执行。
5. 线程失控、越界或路线已失效时，用 `interrupt_agent`；保留已完成结果和 interruption reason。
6. fan-in 前用 `wait_agent` 或 host 等价等待机制收集状态；长任务使用有界等待并继续主线程可独立完成的工作。
7. 当前 host 没有独立 close action 时，不虚构 `close_agent`；记录 completed / failed / interrupted 终态，让 host 回收线程。

状态至少区分：

- `running`
- `completed`
- `failed`
- `interrupted`
- `blocked`
- `missing`

部分成功必须保留。一个 agent 失败不能抹掉其他 agent 已完成的证据。

## Context Fork

先核对当前派发工具的参数 schema；提供 `fork_turns` 时必须显式选择，省略参数不能视作节省上下文。某些 CLI 没有此字段：使用该 host 可验证的最小上下文机制并记录实际参数；无法确认隔离语义时记录限制，由 controller 判断是否降级串行，不传不存在的参数，也不虚报 `none`。支持该字段时遵循：

- `none`：自包含 brief 的独立任务默认使用，包括 implementer / reviewer、代码地图和资料核查；brief 包含目标、绝对路径、约束、所有权、必要接口决策、验证与检查点
- 最近 N 轮：仅在工具明确支持数值且 brief 无法完整表达所需近期决策时选最小 N
- `all`：只有任务真正依赖完整讨论历史时使用；需要说明原因

不要把完整聊天历史、无关工具输出或其他 worker ledger 复制给 agent。reviewer 只接收 brief、report、scoped diff、验证证据和未决 finding。

## 读取与返回预算

- controller 与 child 都先列出当前待证问题，再用搜索定位和必要片段取证；首批通常不超过 3 个文件、工具输出约 4,000 tokens。完整规格确实不可拆分时可扩大，并说明解决哪个问题；这些是可调整预算，不是运行时硬限制。
- 已读资产不重复全文读取；上游文档只取关联章节，不把整页导航、完整日志或全仓 diff 回灌。独立读取可合并，但应先限制每份结果的范围。
- brief 写 `read scope / output budget / stop condition`；child 默认返回约 1,200 中文字以内的结论、文件位置、验证摘要和未决项，长证据放本地文件并给定位。
- controller 信任已有可靠定位，复核接口、风险和冲突；不重新遍历 child 已覆盖的所有源码。证据足够回答当前问题或满足验收即停止读取；日志只能证明已输出摘要，不能据此声称实际 token 硬上限。

## Runtime Capacity

不要再使用“普通任务 1–3、最多 5”作为 Codex 固定上限。

每批派发量按下面方式决定：

```text
available child slots = host session limit - capacity-consuming child threads reported by the host
batch size <= min(independent ready tasks with justified benefit, available child slots)
```

- 主线程始终保留 controller / integrator 职责，不把全部任务和 fan-in 一起外包
- 有两个以上独立证据问题时即可 fan-out；不要求任务先达到高风险或大文件数门槛
- 首批只派当前必要的最小批次；完成后先 fan-in，再判断 ready queue 是否仍需派发，不自动填满 available child slots
- 达到容量时降级为分批并行或串行，不把 capacity exhaustion 写成任务失败
- 只为“可能有帮助”而重复派相同问题会浪费成本；同一问题只保留一个 owner

## Role And Model Defaults

优先按职责使用已加载的 `zc_*` role。执行 [共享选型规则](agent-opportunity-contract.md) 后，在支持覆盖的 `spawn_agent` 调用中显式传入选中的 `model` 和 `reasoning_effort`。只用该工具当前列出的模型及其支持档位。若工具规定覆盖参数需要独立上下文，用 `fork_turns="none"` 并提供自包含 brief；必须完整继承历史时用 `all` 并遵守该模式的参数限制。用户同时硬性要求两种不兼容的行为时，说明取舍。

`zc agent plan` 生成的任务 brief 在未填模型时显示 `platform-default`。controller 应在真实派发前完成选型；若用户要求跟随宿主默认则尊重该要求。实际生效的 role、model 和 effort 以宿主回执为准。缺少匹配角色时，用同等边界的可用角色或交由主线程处理。

Codex 对模型与强度分别解析：角色 TOML 的固定字段优先，其次是单次派发参数、`[agents]` 默认值和父任务。跳过已经由角色固定的字段，其他字段仍可按任务选择。若单次派发或全局默认指定模型但均未指定强度，会使用该模型的默认强度。只固定模型的角色会保留先前解析出的强度，应核对组合可用性。单次派发无需改写用户配置。[官方配置说明](https://learn.chatgpt.com/docs/agent-configuration/subagents#custom-agents)

例如，宿主列出快速通用型与复杂推理型两类模型时，文件定位选前者，跨模块竞态诊断选后者。需要纠正范围或补证据时复用原线程。`followup_task` 若没有选型参数，沿用该线程；确需更换模型时，交接已有证据到新线程并记录原因。

权限继承父会话。角色中的 legacy `sandbox_mode` 不建立独立权限边界，也不覆盖父会话的 sandbox / approval 设置；只读角色正文同样不是强制只读沙箱。派发、写入和 fan-in 以 host 实际生效权限为准，生成配置或静态检查不等于真实子任务已经验证。

## Thread Reuse

- 独立任务启动新线程，避免上下文污染
- 同一任务 clarification / fix / regression 复用 owning thread
- 原 agent 已失败且输入、范围、模型和验证方式都没有变化时，不原样重派
- 改派前记录为什么旧 owner 不再适合，以及新输入发生了什么变化
- 阶段完成只交接结论、变更位置、验证和未决项，不把长期积累的完整上下文继续传给独立任务；不为省额度擅自创建用户可见的新任务、丢弃历史或降低模型与必要验证。
- 执行共享契约的任务内检查点；仅有返工次数不能约束单轮消耗。不要假定 completed 会立即释放容量，下一批以 host 当前状态为准。

## Nested Delegation

子代理可以继续派发子代理，但默认只允许一个额外层级，并同时满足：

- 父任务明确包含可独立子问题
- 仍有 available child slots
- 子任务继承或收窄父任务的文件所有权，不得扩大
- 父 agent 拥有 child fan-in，主 controller 仍拥有全局 fan-in
- 父任务的 loop / token budget 包含其 children，不单独无限扩容

不满足时，由父 agent 自己完成或把建议返回主 controller。

## Writable Shared-Tree Mode

共享工作区写入只在文件所有权完全不重叠时启用：

- 每个 worker 收到唯一文件/目录所有权
- 明确“你不是仓库里唯一 worker，不回滚他人改动”
- controller 不同时修改已分配文件
- 发现同文件或接口冲突立即中断相关 worker，回到 fan-in

## Codex Temporary Worktree Mode

需要独立构建环境、相邻目录隔离或减少共享树冲突，但不需要 tmux / 多 CLI 团队时，使用 Codex 专用临时 worktree：

```bash
zc agent worktree prepare \
  --dir <repo> \
  --run-id <run> \
  --task-id <task> \
  --json

# 审阅 dry-run 后才创建
zc agent worktree prepare ... --apply --json
```

路径位于平台 OS temp 下的 `zc-codex-worktrees/`，不进入仓库 `.worktrees/`，也不占用 Codex Desktop 的 `$CODEX_HOME/worktrees`。worker 必须收到绝对 worktree 路径，所有 shell / edit 操作都限定在该路径。

fan-in 后先展示 cleanup plan：

```bash
zc agent worktree cleanup \
  --dir <repo> \
  --run-id <run> \
  --task-id <task> \
  --agent-state completed \
  --fan-in-collected \
  --json

zc agent worktree cleanup ... --apply --json

zc agent worktree recover \
  --dir <repo> \
  --run-id <run> \
  --task-id <task> \
  --json

zc agent worktree recover ... --apply --json
```

cleanup 只使用 receipt 精确认领路径，并要求：agent 已终态、fan-in 已收集、Git registry / branch / common git dir 匹配、worktree 无 staged / tracked / untracked 变更、cleanup plan 后状态未变化。它不使用 `--force`，不扫描删除整个 OS temp，也不运行全局 `git worktree prune`。

源仓库 dirty 时默认阻止 prepare，因为新 worktree 只基于已提交 `HEAD`。只有 controller 已确认未提交改动与子任务无关时才显式传 `--allow-dirty-source`；receipt 同时记录 dirty paths 与 HEAD-only acknowledgement，不静默复制未提交文件。

- 无独立提交：删除 worktree、receipt、临时空目录和临时 branch
- 有未合入提交：删除 worktree，但保留命名 branch 和 receipt 作为恢复锚点
- dirty / missing / ownership mismatch：阻止清理，保留现场并报告

进程中断或恢复 branch 后续已合入时使用 `recover`。它只按 receipt 处理精确 lease：注册完成的 allocating/orphaned lease 可恢复为 ready；没有 worktree / branch 的 orphan metadata 可释放；已合入 branch 可非 force 删除并清理 receipt；未合入 branch、stale Git registry 或不匹配路径继续阻止。已存在的 worktree / receipt 父级拒绝 symlink，并在变更前复核 canonical containment。lock 带 PID / timestamp；健康 owner 只读等待，只有超过阈值的 dead-owner 或 malformed lock 才进入原子回收。

Codex Desktop chat-level native worktree 仍由 Desktop 管理；不要用 zc manager 清理 `$CODEX_HOME/worktrees`。

## Fan-In Transcript

```text
Codex native fan-in:
- runtime capacity / batch:
- thread ids and roles:
- context fork choice:
- states: running | completed | failed | interrupted | blocked | missing
- changed files / worktree branches:
- findings and accepted results:
- follow-up / message / interrupt history:
- regression evidence:
- final verification:
- cleanup result or recovery anchor:
```
