# 数理家教台 · 给 Claude Code 的工作说明

一对一家教（福建福州、宁德霞浦；初中数学、初中物理、高中数学、高中物理）的备课与上课工具。

- `app/`：上课用的网页（纯静态 PWA，GitHub Pages 发布，iPad 装到主屏幕后离线可用）。没有构建步骤。
- `data/`：**私有**数据仓库 `tutor-desk-data` 的本地克隆（学生、课、题库、试卷图片）。已被 .gitignore 挡住，绝不进公开仓库。
- `tools/td.mjs`：读写 data/ 的命令行工具，备课全靠它。它直接加载 `app/js` 的同一份代码，数据格式和 iPad 端完全一致。

## 铁律

1. 学生、课、题库只存在 `data/`（私有仓库）。不要复制到别处被 git 跟踪的位置，不要贴到网上、issue 或任何公开的地方。
2. 学生只记称呼（如“小林”），不存手机号、身份证号、住址；td.mjs 会拦截手机号和身份证号。
3. 不伪造出处：`source`（年份、地区、考试、学校、题号）只给真实试卷上的题填。你自己出的题 `origin: "AI"`，`source` 留空。
4. 数据只通过 `node tools/td.mjs` 改，不要手改 data/ 里的 JSON（分片、id、updatedAt 都由工具维护）。
5. 开始前 `node tools/td.mjs pull`，改完 `node tools/td.mjs push`，iPad 点同步才能看到。
6. 临时 JSON 写在 `out/`（已忽略），例如 `out/q.json`。

这台电脑第一次用：先 `gh auth login`，再 `node tools/td.mjs init <GitHub用户名>/tutor-desk-data`。

## 命令速查（完整说明：`node tools/td.mjs help`）

| 做什么 | 命令 |
|---|---|
| 拉最新 / 概况 | `pull` / `status` |
| 学情 | `show-student 小林` |
| 看课 | `lessons --status plan`，`show-lesson <课id>`（`--json` 给原始数据） |
| 找题 | `find-questions --course mj --kp mj.quad --origin local --exclude-student 小林 --full` |
| 看题 | `show-question <题id...>` |
| 知识点 / 演示 | `kb mj`（`--search 关键词`），`demos mj` |
| 写入 | `add-questions`、`set-question`、`add-lesson`、`set-lesson`、`add-student`、`set-student`，参数是 JSON 文件 |
| 删除 | `del questions <id>`（会顺带从没上的课里拿掉） |
| 检查 / 上传 | `check` / `push` |
| 讲义 PDF | `handout <课id> [--answers]` |
| 截图形 | `crop <图片> x,y,w,h`（0–1 的比例） |

写入命令先校验：公式能不能排版、知识点 id 对不对、引用的题和演示在不在。有一处 ✗ 就一条都不写，改好再跑；`!` 是提醒，酌情处理。

## 流程一：备课

用户可能贴来 iPad 上“备课指令”复制的一段话（含课 ID 和学情摘要），也可能直接说“给小林备周六的课”。

1. `pull`，然后 `status`。
2. `show-student <学生>`：看目标、学情、薄弱知识点、最近的课后记录和作业、错题本、做过的题。
3. 已有这节课（有课 ID）→ `show-lesson <id>`。还没建 → 课题、日期、时长用户说了就用；没说的按学生的固定时间和上一节的进度合理安排，并在汇报里写明。
4. 定本节目标：1–3 条，具体、能检验（“会用铅垂高求三角形面积的最值”，不要写“掌握二次函数”）。
5. 选题：
   - 先查题库：`find-questions --course <课程> --kp <知识点> --exclude-student <学生> --full`。结果里福州、宁德、霞浦的真题排在最前，优先用；其次是福建其他地市和全国卷。
   - 错题本里同考点的题挑 1–2 道放进“错题回顾”。
   - 题库不够再自己出（流程二），`add-questions` 拿到 id 后再放进课里。
   - 难度梯度：例题 2–3 道（基础 → 典型），练习 3–6 道（基础、中档，最后 1 道提高），按学生水平调整。
6. 编排环节 `blocks`。120 分钟可以参考下面的安排，按实际时长缩放，分钟数加起来约等于课时：

   | 环节 | type | 分钟 |
   |---|---|---|
   | 错题回顾 / 作业讲评 | practice（标题写“错题回顾”） | 10–15 |
   | 知识梳理 | lecture | 10–20 |
   | 互动演示（`demos <课程>` 里有合适的才放） | demo，填 `demo`，要一打开就是某种情形再填 `case` | 5–15 |
   | 例题 | example | 30–40 |
   | 练习 | practice | 30–40 |
   | 小结 | summary | 5–10 |
   | 作业 | homework | 5 |

7. 讲解（lecture、summary 等的 `body`）是上课时投在 iPad 上给学生看的：
   - 要点式，一段 3–8 行，一行一个点；以 `- ` 开头的连续几行会排成列表，空一行分段。
   - 公式用 `$...$`，单独一行的大公式用 `$$...$$`；`**加粗**` 标重点和易错点。
   - 不写大段讲稿和客套话，老师会边讲边用 Pencil 写。
8. 写回：新课用 `add-lesson`；改已有的课用 `set-lesson`（给了 `blocks` 就整组替换，所以先 `show-lesson <id> --json` 拿原始数据，改好再写回）。
9. `check`，然后 `push`。
10. 向用户汇报：课题、目标、环节表（每个环节几分钟、用了哪些题、真题和新题各几道），以及老师要注意的地方（比如“第 3 题计算量大，可以只讲第 (1) 问”）。

## 流程二：出题

iPad 题库里点“变式”会生成一段指令：给一道原题，出 3 道变式。

- 先用 `kb <课程>` 确认知识点 id；题型用这门课自己的题型（`kb` 不带参数可以看到）。
- 贴近福建考试：初中对标福建中考（全省统一命题），高中数学对标新高考Ⅰ卷，高中物理对标福建省自主命题卷。考法、情境、数据风格都往这上面靠。
- 每道题都要：题干完整无歧义、答案唯一、数据好算（答案尽量是整数、简单分数或根式）。`answer` 写最终结果，`solution` 写关键步骤（3–8 行，老师上课能照着讲）。
- **自己验一遍**：独立重做；数值部分可以用 `node -e "..."` 算；选择题确认干扰项不会碰巧也对。没把握就换数据。
- `diff`：1 基础送分，2 基础，3 中档，4 较难（解答题后两问），5 压轴。
- `origin: "AI"`，`source` 留空，`grade` 填年级。
- 写成 JSON 数组存到 `out/q.json`，然后 `add-questions out/q.json`。

## 流程三：试卷截图转文字

iPad 上用“录入试卷”拍照、框题后，每道题是一张图片，标为“待转文字”。

1. `pull`，再 `pending-text`：列出待转的题、图片路径和写回模板。
2. 逐张用 Read 看图，转成文字：
   - 照原题抄，不改数据、不改表述。公式用 LaTeX，选项不带“A.”，填空的空写 `______`，选择题括号写“（　　）”。
   - 有图形（几何图、函数图像、电路图、实验装置）→ `"figure": true`，保留原图；纯文字题 → `"figure": false`。
   - 看不清的字用【?】标出来，不要猜。
   - 图里一般没有答案：自己解出 `answer` 和 `solution`，按流程二验一遍。
   - 顺手补上 `type`、`diff`、`kps`（知识点 id 用 `kb` 查）。
3. 存成 `out/text.json` → `set-question out/text.json` → `push`。

## 流程四：把电脑上的试卷文件录进题库

用户把试卷图片放进 `试卷/`（已被 .gitignore 挡住）请你录入时：

- 用 Read 看图片。PDF 读不了的话，请用户截成图片，或者在 iPad 上用“录入试卷”。
- 每道题：`origin: "import"`；`source` 按试卷填：`year` 四位年份，`region` 用 `kb` 列表里的地区名，`exam` 用 中考 / 高考 / 质检 / 期中 / 期末 / 月考 / 单元测 等，`school` 写学校或卷名，`no` 写题号。
- 有图形的题：`crop <图片> x,y,w,h` 截出图形（比例坐标，先估一个，再用 Read 看截图调整），`img` 填截出来的 png 路径；题干照抄成文字。
- 先录一两道给用户看效果，确认后再整卷录入。
- `add-questions` → `check` → `push`。

## 流程五：学情分析

用户问“小林最近怎么样”“下节课讲什么”时：`show-student`，结合课后记录、错题本、薄弱知识点给建议（下节重点、要回顾的错题、练习量）。要改学生资料（比如更新薄弱知识点），先跟用户说清楚，再用 `set-student`。

## 数据格式

所有记录的 `id`、`createdAt`、`updatedAt` 都由工具生成，不要自己填（`set-*` 只用 `id` 指明改哪条）。

**题目**

```json
{ "course": "mj", "grade": "九年级", "type": "解答题", "diff": 3, "kps": ["mj.quad"],
  "stem": "题干", "options": ["选项内容", "..."], "answer": "答案", "solution": "解析",
  "img": "图片：新题写本地 png/jpg 路径，工具会存好", "origin": "AI",
  "source": { "year": "2025", "region": "福州", "exam": "质检", "school": "卷名或学校", "no": "23" } }
```

- `course`：mj 初中数学、pj 初中物理、mh 高中数学、ph 高中物理。
- `type` 按课程：mj 选择题/填空题/解答题；pj 选择题/填空题/作图题/简答题/实验题/计算题；mh 单选题/多选题/填空题/解答题；ph 单选题/多选题/填空题/实验题/计算题。
- `options` 没有选项就写 `[]`；`kps` 是知识点 id 数组（`kb` 查）。

**课**

```json
{ "student": "小林", "course": "mj", "topic": "课题", "date": "2026-12-20", "time": "09:00", "minutes": 120,
  "goal": "本节目标",
  "blocks": [ { "type": "lecture", "title": "标题", "minutes": 15, "body": "讲解要点", "qids": [], "demo": "", "case": "" } ] }
```

- `add-lesson` 里可以用 `"student": "称呼"` 代替 `studentId`；学生只学一门课时 `course` 可省略。
- `blocks[].type`：lecture 讲解、example 例题、practice 练习、demo 演示、quiz 小测、summary 小结、homework 作业。放题的环节用 example / practice / quiz / homework；演示环节填 `demo`，想一打开就是某种典型情形再填 `case`（比如 `"demo": "lens", "case": "mid"`；id 都用 `demos <课程>` 查）。同一个演示可能同时放在两门课里（如 quad 在初中是二次函数图像，在高中是一元二次不等式），名字和情形按这节课的课程来。
- `results`（课上的 ✓△✗）、`summary`（课后记录）、`homework`、`actualMin`、`status` 是课上和课后在 iPad 上填的，备课时不要动。

**学生**

```json
{ "name": "小林", "grade": "九年级", "subjects": ["数学", "物理"], "region": "福州", "school": "学校",
  "versions": { "mj": "人教版", "pj": "沪科版" }, "goal": "目标", "level": "学情", "weak": ["mj.quadx"],
  "schedule": "每周六 9:00–11:00", "rate": 200, "notes": "备注", "archived": false }
```

### 公式写法（KaTeX）

- 行内 `$...$`，独立成行 `$$...$$`。
- 公式里的汉字放进 `\text{}`：`$F_{\text{浮}}=\rho_{\text{液}}gV_{\text{排}}$`。
- 单位：`$6\,\text{V}$`、`$0.2\,\text{A}$`、`$10\,\Omega$`、`$3\,\text{m/s}$`、`$30^\circ$`。
- 常用：`\dfrac`、`\sqrt{}`、`\angle`、`\triangle`、`\parallel`、`\perp`、`\because`、`\therefore`、`\left( \right)`。
- JSON 里反斜杠要写两个：`"$\\dfrac{1}{2}$"`。
- 换行写 `\n`，空一行（`\n\n`）分段，以 `- ` 开头的连续几行排成列表。

## 福建考试概况（对标用，以当年考试说明为准）

- 中考数学：全省统一命题，150 分 / 120 分钟；近年选择 10、填空 6、解答 9。
- 中考物理：全省统一命题，100 分 / 90 分钟；选择、填空、作图、简答、实验探究、计算。
- 高考数学：新高考Ⅰ卷，150 分 / 120 分钟；单选 8、多选 3、填空 3、解答 5。
- 高考物理：福建省自主命题，100 分 / 75 分钟；单选 4、双项选择 4，另有填空、实验、计算。
- 地区：福州市；宁德市（霞浦县属宁德）。题库的 `region` 用：福州、宁德、霞浦、福建省、厦门、泉州、莆田、漳州、三明、南平、龙岩、全国卷、其他。

## 改 app 代码时

- 原生 JS，无构建：`node serve.js` → http://localhost:5320 预览（`.claude/launch.json` 里叫 jiajiao）。
- 推到 main 后，GitHub Actions 会生成 `app/sw.js`（离线缓存清单）并发布到 GitHub Pages。iPad 打开时在后台只下变了的文件，下齐、核对过才换上，再下一次打开生效。
- 上课必须能离线，国内连 GitHub 又慢又会断，所以离线安装和同步都按“随时会断”来写：逐个下载、按哈希校验、断点续传（`tools/build-sw.mjs`、`app/js/offline.js`），同步请求有时限、会重试（`app/js/sync.js`）。`app/` 里不要引用任何外站资源。改了这几个文件，发布前跑 `node tools/dev/test-offline.mjs` 和 `node tools/dev/test-sync.mjs`（要装 Edge 或 Chrome，各一两分钟）。
- 页面最顶上有一条看不见的 `#edge`（`app/index.html`），是给 iPad 系统认颜色用的。没有它，或者有哪个页面把它藏掉、盖住，iPadOS 就会在顶部盖一层渐变模糊，把顶栏和上课工具栏弄糊，直到重开程序。电脑上看不出来，所以改了外壳样式或加了新页面要跑 `node tools/dev/test-top.mjs`。
- 演示里的表达式、坐标、力、长度、角度都直接写在图上对象的旁边：用 `s.tag`（`app/js/plot.js`，小图像里用 `ch.tag`），会自动找空地、互相避让；`keep` 是老师关掉“图上写出公式和数值”以后还留着的字（点的名字、已知条件）。数写得准用 `=`，四舍五入过的用 `≈`（`P.val`）；数学里能写成根式、分数的写准确值（`demos-math.js` 开头的 `is`、`isRoot`、`pt`；`nice` 还认得 π、e、ln）。零点、极值点、交点都用 `P.roots` 找，它分得清相切、重根和跳跃，不要另写“看变号”。改了 `plot.js` 或 `demos-*.js`，发布前跑 `node tools/dev/test-demos.mjs`（五分钟左右）：每个选项、每根滑块的两头、能拖的点、每种典型情形、播放按钮都走一遍，报错、公式写错、字叠在一起、跑出画面都会列出来，截图在 `out/demos/`；还会拿一批已知答案的函数核对标出来的点。
- 演示按四门课分开：`T.demo({ course })` 是它所属的课，放进另一门课用 `also: { mh: { title, formula, desc } }`。典型情形写在 `cases: [[id, 名字, 初始参数, 课程（省略就是 course）]]`，每门课的第一种是打开时的样子；`mount(host, ctrl, init)` 的 `init` 就是这些初始参数，外加 `init.cid`（从哪门课打开），所以 mount 里的状态都从 `init` 解构、带默认值。播放、时间、最常拖的那根滑块放在图下面一条：`P.bar(ctrl)`；播放 / 暂停按钮用 `P.toggle(P.bar(ctrl), loop, '名字')`，动画走完会自己变回来。上课翻到别的页，演示里的动画由 `T.runDemo` 记下的名单统一停住，翻回来接着走。
- 改存储格式要兼容 iPad 上已有的数据。td.mjs 直接加载 `app/js` 的 core / store / kb，不用另外同步改。
- 测同步不要用真令牌：`tools/dev/fake-github.mjs` 是本地的假 GitHub（用法见文件头）。
