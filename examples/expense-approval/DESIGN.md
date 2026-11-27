---
name: 报销审批
description: 内部财务审批桌面原型
colors:
  background: '#F5F7FA'
  surface: '#FFFFFF'
  foreground: '#182230'
  secondary: '#455468'
  primary: '#2256A5'
  primary-foreground: '#FFFFFF'
  danger: '#982F3C'
  success: '#21654A'
spacing:
  sm: 8px
  md: 16px
  lg: 24px
rounded:
  card: 8px
  control: 6px
---

# 报销审批视觉规格

## Brand & Style

面向内部财务与业务人员，优先展示待处理事项和单据归属。页头保留当前角色和单号。状态标签与处理记录使用一致文案。

## Layout & Spacing

以 1440px 桌面画板为基线。页面主体包含主办事项、单据信息和处理记录。审批条件与关键操作放在同一区域，次级操作邻近主操作。

## Components

复用详情页头、金额摘要、状态标签、处理时间线、按钮和文件条目。为错误、等待和已成功设独立标签样式与文本。沿屏幕从业务概要到操作依次复用这些部件。用 Penpot AI Kit 核对实际样式与布局。
