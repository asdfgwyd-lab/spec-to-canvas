# 从 BMAD 到 Penpot

1. **读取本轮范围。** 用 BMAD 工单的 `R` 编号选择用户已确认的规则。用 `EXPERIENCE.md` 确定角色、操作、状态、画板和连线，用 `DESIGN.md` 提供样式约束。报出当前阶段和下一项动作。影响审批结果、权限或历史单据归属的缺口，回到 BMAD 决策和规格中处理。
2. **调用官方工具。** 先读 `.upstream/penpot-ai-kit/AGENTS.md`，首次 Penpot 工具调用用 `high_level_overview`，再通过 `penpot-router` 选择适合的 Skill 或工作流。确认 Penpot 当前文件、页面和写入范围。参考 AI Kit 的 `prompts/design-brief.md` 从 UX 产出准备画板简报，建屏用 `penpot-build-screen`。按场景补原生点击连线和演示入口，Penpot API 签名用 `penpot_api_info` 查询。已有设计先核对关联的对象与当前连接再修改。
3. **记录关联。** 按 [关联格式](../examples/expense-approval/trace.json)保存目标文件、页面和画板 ID、关键文字 ID 与预期文字、动作图层 ID 和连线目标。每条场景登记需求编号、原生演示入口名称 `flowName`、起点、动作和终点。用 `node prototype/trace.mjs revision <工单>` 取得 `specRevision`。保留对应的工单快照。记录用户确认的业务预期，Penpot 实际结构另存为读回。把关联文件路径和未完成的下一步记录到当前工作项的说明或 BMAD 决策日志。
4. **核对与验收。** `node prototype/trace.mjs inspect <工单> <关联>` 生成只读脚本，交给 Penpot MCP `execute_code`。把实际返回对象保存为回执，再运行 `node prototype/trace.mjs verify <工单> <关联> <回执>`。结构通过后给出具体演示路径和 Penpot 链接，按真实点击结果记录验收范围。视觉检查使用 AI Kit 的屏幕复核能力。

规则变更时，用 `node prototype/trace.mjs impact <关联对应的工单快照> <关联> R3` 找受影响场景。规则编号停用时也用这个快照追溯旧路径。写入前用旧快照和旧关联核对现状，发现手改时说明差异。确认后更新设计关联、重新读回，再用当前工单验新版。未登记的交互会列为差异。写入结果未知时先读回当前文件，避免重复建画板。工具未连接时保留待执行的场景和规格，并报告当前卡点。
