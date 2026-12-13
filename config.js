// ============================================================
// 🎄 璀璨圣诞树 · 两人共享相册配置
// ============================================================
// 1. 本地演示模式：保持 SUPABASE_URL 和 SUPABASE_ANON_KEY 为空即可先在电脑上体验。
// 2. 云端共享模式：按 README.md 教程创建免费 Supabase 项目，
//    把 Project URL 和 anon public key 填到下面，部署上线后发给女朋友，
//    你们俩谁上传照片，对方打开链接就能立刻看到！

window.TREE_CONFIG = {
  // 页面标题与副标题（可改成你们俩的专属文案）
  TREE_TITLE: "Merry Christmas",
  TREE_SUBTITLE: "璀璨圣诞树 · 属于我们的冬日回忆",

  // Supabase 云端配置（填好后自动切换为云端共享模式）
  SUPABASE_URL: "https://zimfujalbvbhbbcdnirc.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_5NRrLtLHyiiOO7ug9_HjeQ_UKLXcf-w",

  // 图片压缩设置（微信手机端上传更快、更清晰省流量）
  MAX_IMAGE_WIDTH: 1400,
  IMAGE_QUALITY: 0.85,
  MAX_FILE_SIZE_MB: 12,
};
