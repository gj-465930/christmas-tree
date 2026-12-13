// ============================================================
// 🎄 应用主逻辑：极简两人共享照片圣诞树
// ============================================================

import { ChristmasTreeScene } from "./tree3d.js?v=4";
import { SharedTreeStorage } from "./storage.js";
import { ChristmasMusicBox } from "./music.js";

const cfg = window.TREE_CONFIG || {};

const els = {
  sceneContainer: document.getElementById("scene-container"),
  quickFileInput: document.getElementById("quick-file-input"),
  title: document.getElementById("tree-title"),
  subtitle: document.getElementById("tree-subtitle"),
  cdDays: document.getElementById("cd-days"),
  cdHours: document.getElementById("cd-hours"),
  cdMins: document.getElementById("cd-mins"),
  cdSecs: document.getElementById("cd-secs"),
  photoCount: document.getElementById("photo-count"),
  envPill: document.getElementById("env-pill"),

  btnGallery: document.getElementById("btn-gallery"),
  btnMorph: document.getElementById("btn-morph"),
  btnMusic: document.getElementById("btn-music"),
  btnRotate: document.getElementById("btn-rotate"),
  btnUpload: document.getElementById("btn-upload"),

  // Lightbox
  lightboxModal: document.getElementById("lightbox-modal"),
  btnCloseLightbox: document.getElementById("btn-close-lightbox"),
  lightboxImg: document.getElementById("lightbox-img"),
  lightboxTime: document.getElementById("lightbox-time"),
  btnDownloadPhoto: document.getElementById("btn-download-photo"),
  btnDeletePhoto: document.getElementById("btn-delete-photo"),

  // 回忆相册抽屉
  drawerBackdrop: document.getElementById("drawer-backdrop"),
  galleryDrawer: document.getElementById("gallery-drawer"),
  btnCloseDrawer: document.getElementById("btn-close-drawer"),
  galleryGrid: document.getElementById("gallery-grid"),
  galleryCount: document.getElementById("gallery-count"),
  btnDrawerUpload: document.getElementById("btn-drawer-upload"),
  btnRefreshGallery: document.getElementById("btn-refresh-gallery"),

  toast: document.getElementById("toast"),
};

const state = {
  photos: [],
  autoRotate: true,
  treeMode: "tree",
  isUploading: false,
  activePhoto: null,
};

// 圣诞节倒计时
function updateCountdown() {
  const now = new Date();
  const year = now.getFullYear();
  let target = new Date(year, 11, 25, 0, 0, 0);
  if (now.getTime() > new Date(year, 11, 26, 0, 0, 0).getTime()) {
    target = new Date(year + 1, 11, 25, 0, 0, 0);
  }
  const diff = Math.max(0, target.getTime() - now.getTime());
  els.cdDays.textContent = String(Math.floor(diff / 86400000));
  els.cdHours.textContent = String(Math.floor((diff % 86400000) / 3600000)).padStart(2, "0");
  els.cdMins.textContent = String(Math.floor((diff % 3600000) / 60000)).padStart(2, "0");
  els.cdSecs.textContent = String(Math.floor((diff % 60000) / 1000)).padStart(2, "0");
}
updateCountdown();
setInterval(updateCountdown, 1000);

// 标题文案
if (cfg.TREE_TITLE) {
  els.title.textContent = cfg.TREE_TITLE;
  document.title = cfg.TREE_TITLE.includes("Merry Christmas")
    ? `璀璨圣诞树 · ${cfg.TREE_TITLE}`
    : `${cfg.TREE_TITLE} · Merry Christmas`;
}
if (cfg.TREE_SUBTITLE) {
  els.subtitle.textContent = cfg.TREE_SUBTITLE;
}

const storage = new SharedTreeStorage(cfg);
const music = new ChristmasMusicBox();

let toastTimer = null;
function showToast(msg, duration = 2400) {
  els.toast.textContent = msg;
  els.toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.remove("show"), duration);
}

function formatTime(iso) {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    const pad = (n) => String(n).padStart(2, "0");
    return `上传于 ${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  } catch {
    return "";
  }
}

// 初始化 3D 圣诞树
const tree = new ChristmasTreeScene(els.sceneContainer, {
  onPhotoClick: (photo) => openLightbox(photo),
});

function syncUI() {
  els.photoCount.textContent = String(state.photos.length);
  els.galleryCount.textContent = `共 ${state.photos.length} 张`;
  tree.setOrnaments(state.photos);
  renderGallery();
}

async function loadPhotos(silent = false) {
  if (!storage.isCloud) {
    els.envPill.style.display = "inline-flex";
    els.envPill.className = "pill demo";
    els.envPill.textContent = "🧪 本地演示";
  } else {
    els.envPill.style.display = "none";
  }

  try {
    state.photos = await storage.fetchAllPhotos();
    syncUI();
    if (!silent) {
      showToast(`✨ 已同步 ${state.photos.length} 张照片`, 1800);
    }
  } catch (err) {
    console.error(err);
    showToast(err.message || "加载照片失败", 3000);
  }
}

function renderGallery() {
  if (state.photos.length === 0) {
    els.galleryGrid.innerHTML = `
      <div class="empty-state" style="grid-column: 1 / -1;">
        树上还没有照片哦 🎄<br />点下方按钮上传你们的合照吧！
      </div>`;
    return;
  }

  els.galleryGrid.innerHTML = "";
  state.photos.forEach((photo) => {
    const item = document.createElement("div");
    item.className = "gallery-item";
    item.innerHTML = `<img class="gallery-thumb" src="${photo.photo_url}" alt="回忆照片" loading="lazy" />`;
    item.addEventListener("click", () => {
      closeGalleryDrawer();
      tree.focusOnPhoto(photo.id);
      openLightbox(photo);
    });
    els.galleryGrid.appendChild(item);
  });
}

// 直接触发选图上传（支持一次多选）
function triggerUpload() {
  if (state.isUploading) return;
  els.quickFileInput.value = "";
  els.quickFileInput.click();
}

els.quickFileInput.addEventListener("change", async (e) => {
  const fileList = Array.from(e.target.files || []);
  if (fileList.length === 0) return;

  const maxMB = cfg.MAX_FILE_SIZE_MB || 12;
  const validFiles = fileList.filter((f) => f.size <= maxMB * 1024 * 1024);
  if (validFiles.length === 0) {
    showToast(`照片太大了，请选择 ${maxMB}MB 以内的图片`);
    return;
  }

  state.isUploading = true;
  els.btnUpload.disabled = true;
  els.btnUpload.textContent = `⏳ 正在挂上 ${validFiles.length} 张照片...`;

  try {
    const newPhotos = await storage.uploadPhotos(validFiles);
    state.photos = [...newPhotos, ...state.photos];
    syncUI();
    showToast(`🎄 已成功挂上 ${newPhotos.length} 张照片！`, 2600);
  } catch (err) {
    console.error(err);
    showToast(err.message || "上传失败，请重试", 3200);
  } finally {
    state.isUploading = false;
    els.btnUpload.disabled = false;
    els.btnUpload.textContent = "📷 上传照片到圣诞树";
  }
});

// Lightbox
function openLightbox(photo) {
  state.activePhoto = photo;
  els.lightboxImg.src = photo.photo_url;
  els.lightboxTime.textContent = formatTime(photo.created_at);
  els.lightboxModal.classList.add("open");
}

function closeLightbox() {
  els.lightboxModal.classList.remove("open");
  state.activePhoto = null;
}

// 抽屉
function openGalleryDrawer() {
  els.drawerBackdrop.classList.add("open");
  els.galleryDrawer.classList.add("open");
}

function closeGalleryDrawer() {
  els.drawerBackdrop.classList.remove("open");
  els.galleryDrawer.classList.remove("open");
}

// 顶部按钮事件
els.btnMorph.addEventListener("click", () => {
  state.treeMode = state.treeMode === "tree" ? "float" : "tree";
  tree.setMode(state.treeMode);
  const isFloat = state.treeMode === "float";
  els.btnMorph.classList.toggle("active", isFloat);
  els.btnMorph.querySelector(".btn-icon").textContent = isFloat ? "🎄" : "🌌";
  els.btnMorph.querySelector(".btn-label").textContent = isFloat ? "聚树" : "星河";
  showToast(isFloat ? "🌌 已绽放为圣诞星河" : "🎄 已聚拢为璀璨圣诞树", 1800);
});

els.btnMusic.addEventListener("click", () => {
  const playing = music.toggle();
  els.btnMusic.classList.toggle("active", playing);
  els.btnMusic.querySelector(".btn-icon").textContent = playing ? "🎵" : "🔇";
  showToast(playing ? "🎵 已开启圣诞八音盒音乐" : "🔇 已暂停音乐", 1600);
});

els.btnRotate.addEventListener("click", () => {
  state.autoRotate = !state.autoRotate;
  tree.setAutoRotate(state.autoRotate);
  els.btnRotate.classList.toggle("active", state.autoRotate);
  showToast(state.autoRotate ? "🔄 已开启自动旋转" : "✋ 已暂停自动旋转", 1500);
});

els.btnUpload.addEventListener("click", triggerUpload);
els.btnDrawerUpload.addEventListener("click", triggerUpload);
els.btnGallery.addEventListener("click", openGalleryDrawer);
els.btnCloseDrawer.addEventListener("click", closeGalleryDrawer);
els.drawerBackdrop.addEventListener("click", closeGalleryDrawer);
els.btnRefreshGallery.addEventListener("click", () => loadPhotos(false));

els.btnCloseLightbox.addEventListener("click", closeLightbox);
els.lightboxModal.addEventListener("click", (e) => {
  if (e.target === els.lightboxModal) closeLightbox();
});

els.btnDownloadPhoto.addEventListener("click", async () => {
  const photo = state.activePhoto;
  if (!photo) return;
  try {
    const res = await fetch(photo.photo_url);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `christmas-memory-${photo.id.slice(0, 6)}.jpg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch {
    window.open(photo.photo_url, "_blank");
    showToast("如在微信内，可长按图片保存到相册", 2600);
  }
});

els.btnDeletePhoto.addEventListener("click", async () => {
  const photo = state.activePhoto;
  if (!photo) return;
  if (!window.confirm("确定要从圣诞树上移除这张照片吗？")) return;

  try {
    await storage.deletePhoto(photo);
    state.photos = state.photos.filter((p) => p.id !== photo.id);
    closeLightbox();
    syncUI();
    showToast("🗑️ 已移除照片", 1800);
  } catch (err) {
    showToast(err.message || "删除失败");
  }
});

// 启动加载
loadPhotos(true);
