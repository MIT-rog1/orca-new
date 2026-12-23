# orca-new

关于 Orca 添加导入已有智能体聊天历史记录和工作区。

## 功能

- 扫描 DSH 工作区与 Orca 支持的本地智能体历史。
- 从 ChatGPT 官方导出文件读取、搜索和预览聊天记录。
- 将所选会话关联到 Orca 工作区，并用 ChatGPT 历史上下文启动新的 Codex 会话。

## 安装

将本仓库下载到 Orca 安装目录的 `new` 子目录（原安装脚本按此目录结构定位 Orca.exe 和 resources/bin/orca.exe）。打开 Orca 后运行 `安装迁移插件.cmd`。已安装时运行 `更新迁移插件.cmd`。

## ChatGPT 导入

在 ChatGPT 设置的“数据控制”中导出数据，解压后在迁移面板填写导出目录或 conversations.json 的绝对路径，点击“读取 ChatGPT 聊天记录”。选择目标工作区后导入。保留导出文件以便后续预览。

续聊会启动新的 Codex 会话，最多传入最近 24,000 字符文本。附件和原 ChatGPT 会话 ID 不会迁移。详见 [插件说明](session-migration/README.md)。

## 测试

运行 `node --test install-migration.test.cjs`，以及 Orca CLI 的 `orca plugin test ./session-migration`。
