# 研究与技术选择依据（第一轮）
研究日期 2026-12-05。优先官方资料与实际可测试的接口，不复制现有产品视觉、文字题库或独有资源。

## 教学
- British Go Association, Teaching Go: https://www.britgo.org/teaching/guide
- 指南 PDF: https://www.britgo.org/files/teaching/beginners.pdf
- 初学教学方法: https://britgo.org/organisers/handbook/club4
- Capture Go: https://britgo.org/capturego
结论：零基础从小棋盘和少量概念出发；先学交点与轮流、气、连接、提子，再补充复杂规则。每次使用短示例，避免一开始塞满术语；吃子小游戏是有用的练习而不是正式围棋胜负标准。课程以原创题目为主。

## 棋力与复盘
- KataGo: https://github.com/lightvector/KataGo
- 分析引擎接口: https://github.com/lightvector/KataGo/blob/master/docs/Analysis_Engine.md
- SGF FF[4] 官方规范: https://sp.red-bean.com/sgf/index.html
结论：浏览器原生规则/启发式算法可作为轻量练习伙伴，独立测试其合法性，但不声称专业段位或真实胜率评估。KataGo 是后续专业分析服务候选，需要模型、运行资源与集成验证。棋谱以 SGF 和 JSON 双格式保留，便于移植和复盘。

## 数据与部署候选
- GitHub Pages: https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages
- Firebase Firestore 存储与配额: https://firebase.google.com/docs/firestore/quotas
- Firebase 离线: https://firebase.google.com/docs/firestore/manage-data/enable-offline
- Firebase 授权: https://firebase.google.com/docs/firestore/security/get-started
- Supabase 空闲暂停: https://supabase.com/docs/guides/platform/free-project-pausing
结论：GitHub 适合代码和版本管理；直接公开写入个人棋谱不合适。Firestore 支持离线同步和身份安全规则；GPT 访问需要另建授权接口。Supabase 能通过现有连接查询，但免费项目低活动可能暂停。私人 GitHub 档案可作授权备份/读取通道，非直接浏览器数据库。
用户已调整筛选条件：网络不列为排除条件。

## 研究迭代与缺口
本轮已查官方资料、GitHub 项目与技术文档。后续需实测第三方棋盘/AI集成、视频教学、X 开发经验；不能把未实际访问的资源标记为已审阅。下一轮优先做真实账号授权、跨设备写读、GPT读取/复现试验。独立网络与部署不在本次提交范围。
