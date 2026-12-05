# weiqi · 棋语 Go Academy
父子围棋成长计划。面向零基础学习者的原创手机围棋 Web App。

## 开发运行
需要 Node.js 20+（运行测试）；浏览器运行本身无外部依赖。
```sh
npm test
npm start
```
打开 http://localhost:8080 。也可使用任意静态 HTTP 服务运行根目录。

## 项目文档
- [研发计划 V3.1](docs/PROJECT-PLAN.md)
- [最佳实践研究](docs/RESEARCH.md)
- [架构与技术决策](docs/ARCHITECTURE.md)
- [质量关卡](docs/QUALITY-GATES.md)
- [围棋规则及计分边界](docs/rules.md)
- [视觉设计](docs/DESIGN.md)
- [数据与 GPT 复盘](docs/RECORDS.md)
- [课程目录](docs/CURRICULUM.md)
- [迭代台账](docs/ITERATION-LOG.md)
- [下一阶段路线](docs/ROADMAP.md)

## 自动测试
[GitHub Actions](https://github.com/hzp15abc-collab/weiqi/actions) 每次提交执行 Node 规则/集成测试及真实 Chromium 浏览器回归。首次完整通过的[运行记录与截图](https://github.com/hzp15abc-collab/weiqi/actions/runs/47490341169)。

## 当前版本
首个本地优先候选版。目标：9/13/19路对弈、交互课程、同机真人、棋谱回放、学习档案和复盘交接。最终发布平台与后端选型待验证，不包含已建立的云数据库或实时远程房间。

- [Firebase Hosting 部署](docs/FIREBASE-DEPLOYMENT.md)
