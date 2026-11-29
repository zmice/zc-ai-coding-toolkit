完整交付任务使用 `skill:sdd-tdd-workflow`。先核对本次交付目标和已有规格、计划、实现及验证证据，从首个尚未满足的阶段进入。阶段顺序、评审条件和验证门禁由该技能维护。

- 目标或验收仍不清楚时，先从 `command:product-analysis` 收敛范围。
- 已有规格可进 `command:task-plan`，已有可执行计划且授权实现可进 `command:build`。
- 已有变更可进 `command:quality-review`。声明完成前用 `command:verify` 核对证据。只有已授权提交时才进入 `command:commit`。

用户只要求规格、计划或审查时，在对应产物完成后交付。
