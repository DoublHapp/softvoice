# 药店销售 AI 回复工作台

一个面向连锁药店私域销售场景的企业微信辅助回复 Demo。客户消息和销售回复都可手工加入模拟会话；销售人员也可以选择具体客户消息，让 AI 结合此前对话生成 3 条安全候选回复，编辑后以文字或真实 MP3 语音形式发送。

## 功能

- 内置药店关怀对话，桌面端提供客户与销售左右双输入
- 移动端通过客户输入与销售输入切换，分别保留两侧草稿
- 客户消息可加入模拟会话；销售回复可直接发送文字或生成 MP3 语音
- 两侧输入支持 Enter 发送、Shift+Enter 换行和中文输入法组合态保护
- 单选顾客消息，AI 使用截至该消息的完整文本上下文
- 固定生成 3 条不同语气的候选回复并支持发送前编辑
- 编辑后的内容可作为文字消息发送到模拟聊天
- MiniMax 云端 TTS 生成真实 MP3，可播放和下载
- 浏览器本地录制销售音色样本并回放，不上传样本
- 桌面工作台双栏与移动端单列响应式布局
- 用药安全约束：不诊断、不擅自停换药、不承诺疗效

## 本地运行

需要 Node.js 20 或更高版本。

```powershell
npm install
Copy-Item .env.example .env
npm run dev
```

在 `.env` 中配置：

```text
OPENAI_API_KEY=你的服务端密钥
OPENAI_BASE_URL=http://www.1314mc.net:1314/v1
OPENAI_MODEL=glm-5.2-G
MINIMAX_API_KEY=你的 MiniMax API Key
MINIMAX_BASE_URL=https://api.minimax.io
MINIMAX_TTS_MODEL=speech-2.8-turbo
MINIMAX_VOICE_ID=female-chengshu
```

OpenAI 兼容配置用于生成候选回复，模型需返回 Chat Completions 兼容信封。候选内容优先使用包含 `candidates` 的严格 JSON；服务端也有限兼容完整 Markdown JSON 代码块、说明文字包裹的平衡 JSON，以及恰好三条的固定语气标签或连续 `1/2/3` 编号文本。所有格式都继续执行三条、非空、单条不超过 500 字和内容去重校验，不会从任意散文中猜测候选。

MiniMax 配置用于生成 MP3。所有密钥只在服务端使用，不会发送到浏览器。Vite 本地开发服务器只负责前端；完整联调 `/api/candidates` 和 `/api/tts` 时使用 `vercel dev` 或 Vercel 预览环境。

## Demo 边界

- 不接入真正的企业微信，发送目标是页面内的模拟聊天区。
- 不保存聊天记录和生成音频；MP3 只存在于当前浏览器会话，刷新后清空。
- 销售音色样本只保存在浏览器内存，不上传、不训练。本期发送语音使用 MiniMax 成熟女性系统音色，并非销售人员本人的克隆音色。
- 当前录音按钮仅用于本地样本录制和回放，不代表系统已经学习或克隆销售人员音色。

## 生产级音色克隆路线

真正的多销售音色克隆需要独立建设身份与租户隔离、声音权属授权、私有样本上传、供应商克隆任务、音色资产状态和删除闭环。浏览器只能提交内部音色标识，供应商 API Key 与真实音色 ID 必须保留在服务端，并在每次合成前验证用户和租户归属。

生产实现还需要上传格式、大小、时长与内容校验，克隆和 TTS 配额、限流、费用控制、审计与告警，以及授权撤回后对供应商文件、克隆音色、自有存储和数据库映射的完整清理。当前公开 Demo 缺少登录、数据库、私有对象存储和后台任务，因此不会直接开放真实音色克隆。

## 验证

```powershell
npm test -- --run
npm run typecheck
npm run lint
npm run build
```

## GitHub + Vercel 自动部署

1. 登录 Vercel，选择 **Add New → Project**，导入 GitHub 仓库 `DoublHapp/softvoice` 并创建新项目。
2. 保持 Root Directory 为 `./`，Framework Preset 选择 Vite，Build Command 使用 `npm run build`，Output Directory 使用 `dist`，Node.js 版本选择 20 或 22。
3. 在 Vercel 项目的 Production、Preview、Development 环境中分别配置 OpenAI 兼容变量以及 `MINIMAX_API_KEY`、`MINIMAX_BASE_URL`、`MINIMAX_TTS_MODEL`、`MINIMAX_VOICE_ID`。不要把真实密钥写入仓库；生产环境的上游地址应使用可信 HTTPS。
4. 完成部署后，通过 HTTPS 地址检查候选生成、候选编辑、文字发送、MP3 生成/播放/下载，以及本地麦克风录制和回放。
5. 在 Vercel 防火墙配置请求速率限制，并在 AI 服务商侧配置预算告警。

Vercel 连接 GitHub 后，推送到 `main` 会自动触发生产部署；推送其他分支或创建 Pull Request 会自动生成预览部署。后续更新只需正常提交并推送：

```powershell
git add .
git commit -m "描述本次更新"
git push
```

本项目没有登录或访问码。任何拿到链接的人都可能消耗 API 额度，不建议在未配置限流和预算告警时公开传播。

## 浏览器兼容

- 候选生成、文字发送、MP3 播放和下载支持现代 Chrome、Edge、Safari 和 Firefox。
- 音色样本录制依赖 `MediaRecorder`，不同浏览器生成的本地录音格式可能不同。
- 麦克风能力需要 HTTPS 或 localhost 安全上下文，并需要用户授权；不支持录音时不影响候选和 TTS 主流程。

## 常见问题

- `SERVER_NOT_CONFIGURED`：检查候选回复和 MiniMax TTS 的 Vercel 环境变量是否完整，并在修改后重新部署。
- `RATE_LIMITED`：等待后重试，并检查供应商额度或平台限流策略。
- `MODEL_RESPONSE_INVALID`：模型已经响应，但内容不符合有限候选格式；可先重试，再按请求时间检查 Vercel Runtime Logs 和模型输出配置，排查时不要记录完整上游响应或顾客内容。
- `UPSTREAM_ERROR`：检查上游认证、模型名称、兼容网关状态和 Vercel Function 日志。
- 无法录音：检查浏览器兼容性、HTTPS、系统麦克风权限和站点权限。
- MP3 生成失败：检查 MiniMax Key、账户余额、模型/音色权限和 Vercel Function 日志。
