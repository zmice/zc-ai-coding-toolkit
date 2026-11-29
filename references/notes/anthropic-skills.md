# Anthropic Skills

Source: `https://github.com/anthropics/skills`

## Status

Active official Agent Skills reference with a public specification pointer, examples, and a skill-creation evaluation workflow.

## Latest Remote Evidence

- remote head: `b29e7cf65e5cb78a5ac33d582270551bc74a14eb`
- observed date: 2026-07-29
- evidence: shallow clone review of `README.md`, `spec`, `template`, and `skills/skill-creator`

## Extractable Upgrades

- Evaluate skills with representative prompts rather than only linting Markdown structure.
- Compare a new skill with no guidance, and an updated skill with the previous version.
- Separate objective assertions from human judgment; do not force subjective quality into weak numeric checks.
- Preserve timing and token evidence where the execution harness exposes it.
- Iterate from observed failures, and generalize corrections instead of overfitting a few prompts.

## License Boundary

- Many example skills are Apache-2.0, but document skills can be source-available rather than open source.
- Review the license inside each skill directory before copying or adapting any content.
- This workspace absorbs rewritten governance mechanics, not document-skill source.

## Recommended Phase

- Fold the baseline / candidate / review loop into the toolkit skill-authoring workflow.
- Keep full benchmark viewers and provider-specific runners out of the core toolkit until a portable harness exists.

## Frontend Design Review 2026-08-05

- remote head remains `b29e7cf65e5cb78a5ac33d582270551bc74a14eb`
- reviewed asset: `skills/frontend-design`
- license: Apache-2.0 at the skill directory level
- extractable value: ground visual direction in the real subject, treat interface copy as design material, separate design planning from implementation, and critique generic defaults before build and after rendering
- registry update: track `skills/frontend-design` explicitly so future UI guidance changes are visible

## Frontend Design Boundary

- Do not copy its full prose or make one aesthetic direction globally mandatory.
- Reuse project design systems and user-provided visual targets before general anti-template advice.
- Keep visual exploration separate from evidence-based review and implementation verification.

## Monitoring Coverage 2026-08-27

- remote head: `3b3fad96af16a10759d930941b4520ba0c40edae`
- added `.claude-plugin` and `THIRD_PARTY_NOTICES.md` to the governance surface
- retained explicit monitoring for `skills/skill-creator` and `skills/frontend-design` instead of registering the whole `skills` tree
- reason: skill-level licenses differ, and monitoring every document skill would blur discovery with permission to absorb; additional skills remain subject to individual license and relevance review

## 2026-11-29 范围复核

`e4bb5d96` 的登记范围外变化包括 DOCX 等文档处理技能。本轮维护重点是 Codex／ChatGPT 的技能触发、工程任务续作和入口迁移，保留现有 source_paths。后续报告可继续显示这一范围差异。

同日在已登记的 [skill-creator 固定版本](https://github.com/anthropics/skills/blob/e4bb5d960d87126ff3b3a8af1a104b7db67560ba/skills/skill-creator/SKILL.md) 复核描述调优方法。将“用共用主题但交付物不同的近邻请求检验误触发”和“隔离调优样本与留出样本”补入本地质量门禁。本次采纳来自既有内容。原文按该目录的 Apache-2.0 许可发布，此处仅重述评估方法，样例按本项目任务编写。
