---
type: initiative
title: 报销审批
sources: [examples/expense-approval/intake.md]
companions: [examples/expense-approval/EXPERIENCE.md, examples/expense-approval/DESIGN.md]
---

# 报销审批

## Requirements

- R1 (员工提交): 员工提交金额、用途和附件后，单据到直属主管待办。
- R2 (缺票): 主管可退回缺票单据并留下原因。员工补交发票后沿原单号重提，返回原主管待办。
- R3 (财务复核): 按新版提交的单据达到 ¥3,000，且单据用途为差旅报销时，主管批准后进入财务复核。低于门槛或为非差旅支出的新单直接待付款。
- R4 (历史版本): 在途旧单保留首次提交时的 ¥5,000 门槛。退回补票后重提也保留原规则。¥3,000 的旧单在主管批准后直接待付款。
- R5 (付款重试): 出纳可以从付款失败状态重试。付款结果未知时只能查询原付款。查到成功回执时标记为已付款。
- R6 (角色权限): 非本单主管打开审批页面时，看到无审批权限提示和返回操作。

## Constraints

- 所有样例为虚构数据。付款为演示状态。
