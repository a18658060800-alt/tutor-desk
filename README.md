# 数理家教台

一对一数理家教（初高中数学、物理）的备课与上课工具，按福建（福州、宁德霞浦）的教材和考试设计。

- **上课在 iPad 上**：一页一个环节或一道题，Apple Pencil 随手写，答案一键显示，✓△✗ 标记自动进错题本；白板和 17 个互动演示。装到主屏幕后完全离线，上课不需要网络，也不需要 Claude。
- **备课在电脑上**：在这个目录里打开 Claude Code，说“给小林备周六的课”。它会看学情、从题库里优先挑福州、宁德、霞浦的真题，不够再出新题，排好环节后上传。
- **两边同步**：数据放在你自己的私有 GitHub 仓库 `tutor-desk-data` 里，iPad 和电脑各存一份，按记录合并。

## 功能

- **上课模式**：封面和目录、计时、翻页（手指滑或键盘），每页的 Pencil 笔迹都会保存；结束页写课后记录和作业，课时自动统计。
- **白板**：方格、坐标系、横线、空白四种底纹，可以多页，也能把题库里的题放上来讲。
- **互动演示**：可拖动、可调参数，演示上也能写字。表达式、坐标、力、长度直接写在图上对象的旁边；想让学生先自己写，就关掉“图上写出公式和数值”。现有 17 个：
  - 初中数学：二次函数图像，动点问题，旋转、轴对称与平移，圆周角与圆心角
  - 高中数学：函数图像实验室，三角函数图像变换，圆锥曲线的定义，正方体的截面
  - 初中物理：凸透镜成像，杠杆平衡，浮力与阿基米德原理，欧姆定律与动态电路
  - 高中物理：平抛运动，带电粒子在磁场中的运动，传送带与板块，机械波，导体棒切割磁感线
- **题库**：可以按课程、知识点、题型、难度、地区、考试筛选；试卷拍照框题录入；一键生成“出变式题”和“转文字”的指令交给 Claude。
- **学生档案**：学情、薄弱知识点、错题本、课时和课时费统计。
- **讲义**：学生版和教师版，打印或存成 PDF。
- **备份**：设置里可以把全部数据导出成一个文件。

## 第一次设置

### 1. iPad：装到主屏幕

用 Safari 打开家教台的网址（本仓库 Settings → Pages 里能看到），点分享按钮 → **添加到主屏幕**。以后都从主屏幕图标打开。

第一次从图标打开时连着网，首页顶上会有“正在下载离线文件”的进度条（约 1 MB，网慢时要一两分钟），走完以后没网也能打开。中途断了会自动接着下。设置 → “离线和更新”里随时能看到核对结果。

> 主屏幕上的家教台和 Safari 里的数据是分开的，所以先添加到主屏幕，再在主屏幕打开的家教台里做下面的同步设置。

### 2. 同步令牌

给 iPad 生成一个只能读写数据仓库的令牌：

1. 在 github.com 点右上角头像 → **Settings** → 左栏最下面 **Developer settings** → **Personal access tokens** → **Fine-grained tokens** → **Generate new token**
2. Token name 随便填（如“iPad 家教台”）；Expiration 选一个期限，到期后重新生成即可
3. Repository access 选 **Only select repositories** → 选 `tutor-desk-data`
4. Permissions → Repository permissions → **Contents** 选 **Read and write**
5. 生成后复制令牌（只显示一次）
6. 在 iPad 的家教台里点右上角齿轮 → 同步：填 GitHub 用户名、仓库名 `tutor-desk-data`、令牌 → **测试连接** → **保存**

令牌只存在这台 iPad 上，只发给 api.github.com。

### 3. 电脑：备课环境

需要 Node.js 18 以上、Git、GitHub CLI（`gh auth login` 登录过）和 Claude Code。

```
git clone https://github.com/<你的用户名>/tutor-desk.git
cd tutor-desk
node tools/td.mjs init <你的用户名>/tutor-desk-data
```

然后在这个目录里打开 Claude Code 就能用了，流程写在 [CLAUDE.md](CLAUDE.md) 里。

## 日常怎么用

| 时间 | 在哪 | 做什么 |
|---|---|---|
| 课前 | 电脑 | Claude Code：“给小林备周六的课”（或者粘贴 iPad 上“备课指令”复制的那段话） |
| 课前 | iPad | 点右上角同步，课就到了。首页那节课下面写着“没网也能上这节课”，就可以出门 |
| 上课 | iPad | 今天 → 开始上课。没网也行 |
| 课后 | iPad | 结束页写记录和作业；有网时会自动同步 |
| 有新试卷 | iPad + 电脑 | iPad 上 题库 → 录入试卷，拍照框题；电脑上跟 Claude 说“把待转文字的题转成文字” |

## 隐私

- 这个仓库是公开的，里面只有程序代码，没有任何学生信息和题目。
- 学生、课、题库、试卷图片只存在私有仓库 `tutor-desk-data` 和你自己的设备上。
- 学生只记称呼，不要填手机号、身份证号。

## 目录

| 路径 | 是什么 |
|---|---|
| `app/` | 网页本体，GitHub Pages 发布的就是这个目录 |
| `tools/td.mjs` | 电脑端数据工具（Claude Code 备课用），`node tools/td.mjs help` |
| `tools/build-sw.mjs` | 生成离线缓存清单，发布时自动运行 |
| `tools/make-icons.mjs` | 生成图标 |
| `tools/dev/fake-github.mjs` | 本地测试同步用的假 GitHub |
| `serve.js` | 本地预览：`node serve.js` → http://localhost:5320 |

公式排版用的是 [KaTeX](https://katex.org)（MIT 许可，在 `app/vendor/katex`）。
