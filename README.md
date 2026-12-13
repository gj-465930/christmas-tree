# 🎄 璀璨圣诞树 · 两人专属共享相册版

专为情侣/两人打造的 **3D 璀璨圣诞树** 共享网页：
- ✨ **影院级 3D 效果**：UnrealBloom 真实星光辉光、3D 金属礼盒与彩球、五圈螺旋呼吸彩灯、立体发光五角星、飘雪、圣诞节实时倒计时、一键切换「聚树 / 绽放星河」。
- 📷 **两人云端共享**：没有任何复杂模式或弹窗，直接点「上传照片到圣诞树」（支持一次多选），你们俩谁传了照片，对方打开同一个微信链接就能立刻看到，也能一起管理、保存或删除。
- 🪞 **修复照片镜像问题**：每个 3D 鎏金相框均采用**双面正像贴图**，无论从树外正面看，还是旋转到背面看，照片都不会左右颠倒镜像！

---

## 一、本地先体验（10 秒）

1. 双击 **`start.bat`**（或在浏览器打开 `http://localhost:8088`）。
2. 点底部 **「📷 上传照片到圣诞树」**，可以一次选多张照片挂上 3D 圣诞树，旋转看看正反面效果。

---

## 二、5 分钟免费配置云端（你和女朋友实时共享）

### 第 1 步：建一个免费的 Supabase 存图空间
1. 打开 [https://supabase.com](https://supabase.com) 登录（可用 GitHub 一键登录）。
2. 点 **New Project** 创建项目（地区选 **Tokyo** 或 **Singapore**），等 1 分钟初始化完成。
3. 左侧点 **SQL Editor** → **New query**，把本项目 `supabase/schema.sql` 全部复制进去点 **Run**（看到 `Success` 即可）。
4. 左下角点 **Project Settings → API**，复制：
   - **Project URL**（`https://xxxx.supabase.co`）
   - **anon public** key
5. 打开 `config.js`，填到 `SUPABASE_URL` 和 `SUPABASE_ANON_KEY` 里保存。

### 第 2 步：免费部署到 GitHub Pages（微信直接打开）
1. 在 [https://github.com](https://github.com) 新建一个仓库（仓库名可以起个只有你们俩知道的名字，例如 `xmas-2026-our-tree`）。
2. 把本项目文件夹里的所有文件上传到仓库（包含 `vendor/`、`js/`、`css/`）。
3. 在仓库 **Settings → Pages** 里选择 `main` 分支 `/ (root)` 点 **Save**。
4. 等 1 分钟就会生成专属网址，直接把链接发给女朋友的微信，只有你们俩知道这个链接，双方打开就能互传照片、一起看这棵专属圣诞树！
