# Firebase Hosting 部署
目标：在 Firebase 托管手机围棋网页，继续使用 GitHub 作为源代码和持续验收中心。优先 Spark 免费方案；不自动开通收费计划。
当前项目配置不含 Firebase 项目 ID 或秘密；须使用所有者授权账号确认实际项目 ID。
- `npm run build` 生成 dist，严格只包含六项网页运行资产。
- `firebase deploy --only hosting --project <项目ID>` 仅部署网页，不修改数据库、其他应用或规则。
- 真实部署后打开实际 Hosting URL，在移动浏览器回归课程、对弈与棋谱存储。
- 后续授权 GitHub 自动部署连接，部署凭据通过安全的 GitHub Secret 保存，不提交到公开仓库。
- Firestore、Authentication、远程对弈与 GPT 后台读取是独立后端连接阶段。在连接并通过读写/授权/重放测试前，页面继续诚实标注本地存储；不声称跨设备自动同步。
参考：https://firebase.google.com/docs/hosting/quickstart 、https://firebase.google.com/docs/hosting/github-integration
