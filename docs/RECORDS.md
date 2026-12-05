# 棋谱、学习档案与 GPT 复盘

## 当前能力

- 浏览器在每次保存后记录完整初始局面、规则、棋盘尺寸、贴目及落子序列；刷新后由规则引擎逐手校验并重建，不把截图当棋谱。
- `personal`（个人）和 `family`（亲子）各自保留所有已保存棋局（受设备存储容量限制，不自动按数量删除）、当前棋局和课程进度。每课统计完成状态、答题次数、正确次数、错误次数及最近 10 次具体反馈。
- 数据版本 `2` 兼容旧版本；旧式单一学习者数据迁入个人身份。若浏览器禁用存储或容量不足，退回本次会话内存，UI 应提示导出备份，不能宣称长期保存成功。
- 单局 JSON：`format=weiqi-school`, `version=1`，具备初始布局与完整落子序列，可导入重建；SGF：可用常见棋谱浏览器打开；`WQ1.` 文本对局码可经用户主动复制，实现跨设备轮流接续。
- 学习档案 JSON：`format=weiqi-school-learning`, `version=2`，含当前身份、学习统计及其棋谱；是用户主动备份/分析材料，并非自动云端同步。
- `prompt(game, meta)` 生成通俗的 GPT 教练指令以及棋盘坐标、实时局面、逐手历史、SGF。通过主动复制或分享至聊天，ChatGPT 才能获得文本数据。没有网页 OAuth 连接或后台自动上传，ChatGPT 不能主动读取 Safari localStorage。

## 界面接入

```js
const id = GoRecords.newId();
GoRecords.save(game, { id, mode: 'human', profile: GoRecords.profile() });
GoRecords.attempt('capture-1', false, { x: 3, y: 2, reason: '尚有一口气' });
GoRecords.complete('capture-1');
const profile = GoRecords.stats();
const text = GoRecords.prompt(game, { mode: '双人' });
await GoRecords.copy(text); // only on explicit user interaction
```

- `GoRecords.setProfile('personal'|'family')` 后重新读取对应棋局及课程。
- 另存新局应显式 `newId()` 或 `resetActive()`，否则保存为当前局面。
- 导入别人的棋谱时建议另存新 ID，移除其 `meta.profile` 后按当前身份保存。

## 后续云端接口设计（未接通）

优先独立应用数据库，避免既有业务数据混入。选用认证和数据库的独立项目；仅在 HTTPS 页面使用公开客户端配置，服务端秘密永不得进入静态网站。用户会话标识与对局成员绑定。后端建议如下：

1. `POST /rooms`：创建邀请码和对局，从服务器初始化棋局版本。
2. `POST /rooms/{roomId}/moves`：请求附带 `clientMoveId`、`expectedRevision`、坐标/停着；后端检验用户身份、轮次、规则合法性与修订版本，事务追加棋步；重复 ID 幂等返回，版本冲突要求刷新。
3. `GET /rooms/{roomId}`：仅对局成员读取完整棋谱；实时订阅只推送授权房间事件。断线重连时从服务器棋谱重建。
4. `GET /me/games` 与 `POST /me/games`：用户认证、所属数据授权；服务端验证序列；不可匿名索引全部棋谱。
5. `POST /me/learning`：存储课程事件与进度，幂等写入；默认不收集儿童姓名、生日等非必要身份资料。
6. 提供单局/学校档案的显式分享功能，访问令牌短时有效、可撤销；GPT 连接需明确授权后获取该局棋谱。

离线时仍使用本地棋谱作为可用性保障。没有独立后端账户和可验证服务之前，标记远程联机和跨设备自动云同步为待连接。
