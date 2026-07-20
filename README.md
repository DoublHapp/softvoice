# 轻语 AI

一个轻量的 AI 文字与语音聊天 MVP。网页支持文字输入、浏览器语音识别、AI 流式回复和自动分段朗读，不保存聊天记录，也不会把 API Key 发送到浏览器。

## 功能

- OpenAI Chat Completions 兼容接口
- 流式文字回复与随时停止
- 浏览器语音转文字，确认后发送
- AI 回复自动分句朗读，长句会在合适停顿处提前开始
- 当前设备中文音色、语速、音量和音调设置
- 最近 10 轮上下文与流式渲染优化
- 新建对话与复制回复
- 桌面、移动端响应式界面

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
```

Vite 本地开发服务器只负责前端。若要联调 `/api/chat`，推荐安装 Vercel CLI 后运行 `vercel dev`，或部署到 Vercel 预览环境。

## 回复速度

- 页面保留当前会话的全部消息，但每次请求只向模型发送最近 10 轮问答，以减少长对话的上下文预填充时间。
- 服务端收到上游内容后立即流式转发；前端按浏览器帧合并高频文字更新，不延迟朗读分句。
- 开发模式会生成 `voice-chat:headers`、`voice-chat:first-chunk` 和 `voice-chat:complete` 三项 Performance Measure。可在浏览器 Performance 面板或控制台执行 `performance.getEntriesByType('measure')` 查看。

## 朗读设置

- 点击顶部齿轮按钮可选择当前设备提供的中文音色，并调节语速、音量和音调。
- 语速范围为 `0.5–2.0x`，音量范围为 `0–100%`，音调范围为 `0.5–2.0`。
- 设置保存在当前浏览器的 `localStorage`，刷新页面后继续生效，不会上传到服务端。
- 不同设备和操作系统提供的音色不同；保存的音色不可用时会安全回退到系统默认中文音色。
- 完整句仍然优先朗读；连续约 32 个字符没有句末标点时，会优先在逗号、分号或冒号处提前朗读，减少首段声音等待。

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
3. 在 Vercel 项目的 Production、Preview、Development 环境中分别配置 `OPENAI_API_KEY`、`OPENAI_BASE_URL` 和 `OPENAI_MODEL`。不要把真实密钥写入仓库；生产环境的 `OPENAI_BASE_URL` 应使用可信 HTTPS 地址。
4. 完成首次部署后，通过 HTTPS 地址检查页面、`/api/chat` 流式回复、麦克风权限、语音识别和自动朗读。
5. 在 Vercel 防火墙配置请求速率限制，并在 AI 服务商侧配置预算告警。

Vercel 连接 GitHub 后，推送到 `main` 会自动触发生产部署；推送其他分支或创建 Pull Request 会自动生成预览部署。后续更新只需正常提交并推送：

```powershell
git add .
git commit -m "描述本次更新"
git push
```

本项目没有登录或访问码。任何拿到链接的人都可能消耗 API 额度，不建议在未配置限流和预算告警时公开传播。

## 浏览器兼容

- 文字聊天：现代 Chrome、Edge、Safari 和 Firefox。
- 语音朗读：依赖浏览器 `speechSynthesis`，可用中文音色和参数支持程度由浏览器及操作系统决定。
- 语音识别：优先支持桌面及 Android Chrome/Edge；不支持时自动降级为文字聊天。
- 麦克风能力需要 HTTPS 或本地安全上下文，并需要用户授权。

## 常见问题

- `SERVER_NOT_CONFIGURED`：检查 Vercel 或本地服务端环境变量是否完整。
- `RATE_LIMITED`：等待后重试，并检查供应商额度或平台限流策略。
- 无法录音：检查浏览器兼容性、HTTPS、系统麦克风权限和站点权限。
- 没有声音：确认顶部“自动朗读”已开启，并检查系统音量及浏览器语音服务。
