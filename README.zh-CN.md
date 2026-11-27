# SpecToCanvas · 从需求到原型

[English](README.md) · 简体中文

**把业务规则问清楚，做成可编辑原型。规则变了，继续更新同一份。**

SpecToCanvas 是面向产品经理的开源原型工作流，在 Codex 中运行。用 BMAD 把角色、权限、状态和例外梳理成可验收的需求，再生成带点击路径的 Penpot 原型。确认过的决定和待办保存在项目里，下次打开新对话可以接着做。

[快速开始](#快速开始) · [报销案例](#报销案例) · [原型交接](prototype/handoff.md) · [MIT 许可](LICENSE)

## 快速开始

**1. 安装项目依赖。** 下载项目，在项目根目录运行。需要 Bash、Node.js 22+ 和 uv。安装脚本会校验并安装固定版本的 BMAD 和 Penpot AI Kit。 [安装 uv](https://docs.astral.sh/uv/getting-started/installation/)

```bash
bash setup.sh
```

**2. 打开 Codex 并试跑案例。** 在 Codex 中打开项目目录，发出下面这句话。生成画板前，按官方指南把 Penpot MCP 接入 Codex，在 Penpot 新建一个空白文件，再从 `File → MCP Server → Connect` 连接当前文件。只梳理需求时可以先跳过 Penpot 设置。 [Penpot MCP 指南](https://help.penpot.app/mcp/)

> 帮我走一遍虚构报销审批案例。先读 `examples/expense-approval/intake.md`，问我会影响审批结果的待确认规则。规则确认后，整理功能和验收场景，再在我打开的 Penpot 文件里生成可编辑原型。

**3. 暂停或继续。** 可以说「先停在这里，记录已确认的规则和下一步」。在同一个项目目录开新对话，说「继续报销审批原型」，Agent 会先读取上次的进度，再接着未完成的步骤。

## 从你手头的材料开始

| 你有 | Agent 和你一起做什么 |
| --- | --- |
| 一个想法或一段口头需求 | 问清角色、状态和例外，确认关键规则，整理功能和验收场景。 |
| 一份 PRD 或交互稿 | 沿用已有内容，补齐影响操作结果的缺口，再生成可编辑画板、点击连线和演示入口。 |
| 一份原型和一条新规则 | 有项目关联记录时，按需求编号找出受影响的场景，读取当前画布，再确认更新范围。 |

BMAD 的需求和 UX 工作流负责提问、记录决定和提示下一步。Penpot AI Kit 负责生成原生画板。SpecToCanvas 把需求编号和画板、交互、验收记录连起来，让每次改动都能找到对应的规则和需要重验的场景。项目文件保存已确认的业务规则。若有人在 Penpot 手改关联对象，Agent 在核对时报告差异，由你决定如何处理。 [查看原型交接](prototype/handoff.md)

## 报销案例

财务把新版差旅单的复核门槛从 **¥3,000（含）调整到 ¥4,000（含）**。历史单据沿用首次提交时的规则，退回补票后同样适用。

| 主管批准的单据 | 变更前 | 变更后 |
| --- | --- | --- |
| 新版差旅 ¥3,000 | 财务复核 | 直接待付款 |
| 新版差旅 ¥4,000 | 财务复核 | 财务复核 |
| 按 ¥5,000 门槛提交的历史差旅 ¥3,000 | 直接待付款 | 直接待付款 |

在实机验收中，Agent 从新的 Codex 会话恢复工作，用原需求编号 R3、R4 更新规则与规格，再局部更新同一份 Penpot 文件。新版通过了 11 条路径的画布结构核对，旧单、非差旅等 11 张受保护画板和 4 个演示入口通过了基线对比。新增路径的真人点击结果仍待确认。 [需求样例](examples/expense-approval/requirements.md) · [变更验收记录](examples/expense-approval/acceptance.md#v2-规则变更验收)

## 在本地复现

在项目根目录运行测试，并用虚构样例查看 R3 关联的场景。本地关联文件和回执使用模拟数据，可以在没有 Penpot 连接的情况下运行。

```bash
export PATH="$PWD/.upstream/bin:$PATH"
node --test test/*.test.mjs
node prototype/trace.mjs impact examples/expense-approval/requirements.md examples/expense-approval/trace.json R3
```

如果已有上游源码归档，可以运行 `bash setup.sh /归档目录`。归档文件名为 `bmad.tar.gz` 和 `penpot-ai-kit.tar.gz`，安装时会核对 SHA-256。

## 开源许可与致谢

本项目的接入代码、文档和虚构案例使用 [MIT 许可](LICENSE)。

- BMAD 提供需求引导、项目记录和跨会话续做机制，项目固定使用 `e435a225`，遵循上游 MIT 许可。 [BMAD 项目](https://github.com/bmad-code-org/BMAD-METHOD) · [固定版本](https://github.com/bmad-code-org/BMAD-METHOD/tree/e435a22574fe55722841086e5566420178b98df3)
- Penpot AI Kit 提供原生画布工作流，项目固定使用 v0.5.1 的 `fe4f99e5`，遵循上游 CC BY 4.0 许可。 [Penpot AI Kit 固定版本](https://github.com/penpot/penpot-ai-kit/tree/fe4f99e51c7149512d50cd75f0d55204c2458664)

上游源码和原始许可随各自的归档保存在本地 `.upstream/`。
