# 代码审查与质量

## 何时使用

- 需要判断一组变更能否合并时
- 需要核查特定文件、补丁或行为的实现风险时

## 选择审查范围

- **局部审查**：聚焦用户指定的变更和必要调用、测试与约束。记录实际核对的版本、文件和未覆盖范围，给出范围内的发现或结果。
- **合并评估或需要汇总的分片审查**：读取 `references/review-coverage-contract.md`，固定 diff identity，枚举完整 changed-file manifest，为每个变更对象记录 `reviewed`、`skipped(reason)` 或 `failed`。分片按分配范围写回执，由汇总者核对全量覆盖及输入漂移。
- 缺少 diff 或验证证据时，报告限制并继续能以现有材料完成的检查。审查目标含合并结论且缺少必要覆盖或证据时，按结论门禁处理。

## 执行步骤

首次采集补丁前就关闭 Git 外部 diff 与 textconv，避免执行仓库配置的转换程序或把转换结果当作原始变更。所有用于审查或哈希的 `diff` / `show` 补丁命令都带 `--no-ext-diff --no-textconv`；不要先运行普通 diff 试探再补安全版本。工作树示例：

```sh
git --no-pager diff --no-ext-diff --no-textconv --no-color HEAD -- <path>
```

提交或范围审查替换为对应 refs。untracked 文件直接读取。明确给出前后文件的非 Git 审查可直接比对两份内容。

1. 对照任务、调用关系和验证证据，按改动风险检查正确性、可读性、架构、安全与性能。检查测试是否证明实际行为，并关注改动带来的维护或使用成本。
2. 变更涉及信任边界、权限、敏感数据或不可信输入时，按风险读取 `skill:security-and-hardening` 及其安全检查清单。性能高风险时读取 `references/performance-checklist.md`，需要测量时转 `skill:performance-optimization`。
3. 对每条 finding 核对反例、现有 guard 和调用约束。按 `Critical / Important / Suggestion` 分级，先报问题，附位置、触发条件、影响、代码证据以及修复和复验方向。证据不足的假设单独标记。

## 推荐结论格式

合并评估给出可执行推荐并附覆盖回执：

```text
Recommendation: <Approve / Request changes / Defer> because <evidence, risk, and trade-off>.
```

按覆盖契约判定 `Approve`。需要覆盖完整、Critical 已解决、Important 已解决或明确延后、必要验证可信，并写明剩余风险。`Request changes` 列阻塞问题。`Defer` 列证据缺口、负责人和恢复条件。

## 结构性红旗

以下问题即使 diff 不大，也要作为架构或可维护性风险审查：

- 多个独立调用点重复同一项稳定决策时，先判断删除、复用或局部数据映射能否解决；只有这些方式不能降低复杂度，才把它视为缺少领域模型、策略表或 dispatcher 的证据。
- shared / common 模块里出现 feature-specific 分支，通常说明边界泄漏；优先建议把专属逻辑下沉到调用方、adapter 或策略实现。
- 重构只是把复杂度从一个文件搬到另一个文件，没有减少状态、分支、耦合或重复时，不应算质量改善。
- 文件已经过大、职责混杂或新增逻辑需要读很远的上下文才能判断正确时，即使本次新增行数少，也要指出后续维护风险。
- finding 不能只说“建议抽象一下”；remedy 按删除、复用仓库能力、使用标准库或平台原生能力、内联无效抽象、移动边界、缩小公共 API 的顺序评估，只有当前消费者和稳定边界提供证据时才新增模型或 dispatcher。

## 与其他技能的衔接

- 用 `skill:verification-before-completion` 核对必要验证是否足以支撑结论。是否需要测试、构建或运行验证取决于变更风险和项目门禁。
- 已授权修复时进入 `skill:review-response-and-resolution`。仅审查时在报告列出修复和复验方向。

性能清单许可证随产物分发于 `references/LICENSE-agent-skills.txt`。
