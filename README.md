# 项目记忆边界

`@local/dsh-project-memory` 是 **dsh-ai-for-memory 的策略层**，不是另一套记忆引擎。记忆的保存、整理、检索、注入和「AI 记忆」面板都由 dsh-ai-for-memory 负责；本插件只决定三件事：

1. 是否放行随 DeepSeek 官方模型请求附带的 `dsh_session_log`；
2. 每个 DSH 项目（Workspace）使用独立记忆库，还是加入共享项目记忆池；
3. 每个对话的记忆是否允许同一记忆空间内的其他对话读取。

已在 DSH `0.3.0-rc.4` 和 `dsh-ai-for-memory@0.8.9` 上实现。插件从侧栏「项目记忆」进入，并在每个对话的输入框下方显示一个记忆范围按钮。

## 安装

在 DSH 的 **插件 → 添加插件** 中粘贴仓库地址 <https://github.com/1289641966-stack/dsh-project-memory>，确认安装即可。仓库根目录就是完整 bundle，无需克隆、构建、修改 profile 或填写本地路径。

本插件是 `dsh-ai-for-memory` 的**策略层**，完整记忆功能需要同一 profile 已安装并启用 `dsh-ai-for-memory@0.8.9`（已验证版本）。若尚未安装，在 **插件 → 添加插件** 中先安装它，再启用本插件。若找不到引擎或其内部布局不兼容，本插件的记忆范围开关会停用并显示「记忆引擎不可用」，上传闸门仍可独立工作。

Host 侧需要 `webServer`、`sessionLogDeepSeek`、`workspaceRegistry`。

## 三个开关的准确含义

### 1. 云端上传与训练

- 开关：**允许官方请求附带会话日志**；插件首次启用时默认关闭（拦截）。
- 开启时插件不阻止 `dsh_session_log`；关闭时本插件通过 `sessionLogDeepSeek.registerExclusion()` 让官方模型请求省略该请求字段及其接受回调。
- 这**只控制 DSH 附加的会话日志**。它不是 DeepSeek 服务端的训练退出开关；模型输入仍然要发给模型才能得到回复，DeepSeek 是否会把这些数据用于训练由 [DeepSeek Harness 隐私政策](https://www.deepseek.com/harness/privacy/) 决定。政策给出的训练退出联系方式是 `harness-privacy@deepseek.com`。
- DSH 原生的模型设置里也有上传会话日志的开关；两处同时生效，任一处禁止都不会附带日志。

### 2. 项目记忆独立

开关位置：项目详情里的「项目记忆独立」，或编辑/新建项目对话框。

- **开（独立）**：项目使用自己的 `<workspace>/.ai-for-memory/` 真实目录，dsh-ai-for-memory 的记忆库、共享层和对话都只在这个项目根下。
- **关（共享）**：插件把 `<workspace>/.ai-for-memory` 换成指向 `$DSH_HOME/project-memory/shared-pool` 的目录 junction（Windows 目录联接）。所有设为共享的项目以及它们里面设为开放的对话使用同一个 dsh-ai-for-memory 记忆库。
- 这会把**整个 ai-for-memory 根目录**（包括它的共享层和各对话存储）放进共同记忆池；它不会修改 dsh-ai-for-memory 的代码或数据库格式。
- 切回独立：只删除 junction，新独立记忆从空目录开始；原数据仍在共享池，不会复制回项目，也不会合并。插件在界面上明确说明这一点。
- 数据保护：第一次把已有真实独立记忆的项目设为共享时，该目录本身成为共享池（不复制、不丢数据）；共享池已有数据后，另一个已有独立记忆的项目加入共享池时，先把旧独立记忆移动到 `$DSH_HOME/project-memory/independent-backups/` 再切换，绝不自动合并。界面提示会显示备份路径。
- 原有的 ai-for-memory 面板仍可打开，但共享池中的项目会看到同一个引擎根目录。
- 原生 DSH 侧栏的「添加工作区」不知道这个选项；通过原生流程新建的项目默认独立，之后再在本插件页面切换即可。本插件的「新建项目」在创建时就带上该选择。

### 3. 对话记忆独立

开关位置：每个对话的输入框下方按钮；插件页面的对话列表也提供同一个开关。

- 开关直接读写 dsh-ai-for-memory 自己的会话元数据（`session.json` 的 `public` / `viewers`），并保留引擎的三种授权状态：
  - **仅自己可读（独立）**：`public=false` 且 `viewers=[]`，撤销此前对该对话的全部读取授权；其他对话不能读取此对话的记忆。
  - **指定 N 个可读**：引擎面板设置的 `viewers` 名单。本插件只显示状态，并提供「收回授权」；名单本身仍由 dsh-ai-for-memory 面板管理。收回前会单独确认，不会静默清空名单。
  - **全员可读（开放）**：`public=true`，同一记忆空间内的其他对话可以**读取**此对话的记忆。设为开放或收回授权前都会确认。
- **这是单向的读取授权，不是把此对话退出所有跨对话召回。** 「独立」只表示其他对话不能读取此对话；此对话自己仍可读取其他已获授权开放的对话，也仍可读取当前记忆空间的共享层（引擎无命中时还可能回退到共享层）。共享层不受这个开关控制，共享项目池中的同空间对话都能读取它。
- 同一记忆空间：独立项目里就是本项目的对话；共享项目池里则是共享池内所有设为共享的项目的对话。
- 新建对话在 ai-for-memory 中默认 `public=false`，因此默认独立；它也可以在发送第一条消息前从输入框下方切换。若在 ai-for-memory 自己的面板中设置了开放，本插件页面会按引擎实际元数据把该对话显示为「已开放」。
- 独立只约束记忆共享，不改变 dsh-ai-for-memory 的自动记录/摘要行为；聊天内容本身仍按云端模型请求发送给模型。

### 切换共享池时会发生什么

- 加入、退出前都会弹出确认，说明搬迁、备份和授权撤销的范围。
- 首次加入且共享池为空时，现有 `.ai-for-memory` 原地成为共享池；共享池已有数据时，后来加入项目的旧独立记忆先完整备份到 `$DSH_HOME/project-memory/independent-backups/`，不合并。插件页面的「上次项目记忆切换结果」会一直显示备份路径和「不会自动恢复」的提示，重启后仍保留。
- 退出共享池前先撤销该项目全部对话在池中的读取授权（`public=false`、`viewers=[]`）；如果无法确认撤销完成，就不退出并在界面报错。退出只移除 junction，旧对话记忆与共享层仍留在共享池，新的独立库从空目录开始，不自动恢复旧内容。

## 数据与实现

- 本插件的策略文件：`$DSH_HOME/project-memory/state.json`（只有上传放行状态和共享项目的选择，没有对话正文或记忆正文）。
- 共享池：`$DSH_HOME/project-memory/shared-pool/`。
- 备份：`$DSH_HOME/project-memory/independent-backups/<workspaceId>-<timestamp>/`。
- 记忆文件、会话授权由 dsh-ai-for-memory 自己维护；本插件不注册记忆工具，也不自行保存任何记忆条目。
- 会话共享适配器读取 `dsh-ai-for-memory` 包内的 `lib/scopes.js`（`MemoryScopes`）。这是其 `0.8.9` 的内部模块；引擎升级若改布局，本插件报「记忆引擎不可用」并停用相应开关，不会直接改未知文件。
- HTTP 接口仅由带 `auth: 'required'` 的 `ctx.webServer` 前缀 `/api/project-memory` 提供。

## 测试

```powershell
node --test tests/*.test.mjs
```

测试覆盖设置文件、默认值、junction 创建/解绑、首次接管、备份保护、冲突拒绝、真实引擎的授权撤销回归（A 开放 → A 退出 → B 不可读），以及清单/字典完整性。
