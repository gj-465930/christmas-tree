// ============================================================
// ☁️ 两人共享照片存储层（Supabase 云端模式 + 本地 IndexedDB 演示模式）
// 无需口令/主人模式：打开链接即可查看所有共享照片，双方都能随时上传与删除
// ============================================================

const DB_NAME = "christmas_tree_couple_shared_v1";
const STORE_NAME = "photos";
const BUCKET_NAME = "christmas-photos";

function randomId() {
  if (crypto && crypto.randomUUID) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * 客户端压缩图片（兼容手机相册/微信原图，自动处理方向并加速上传）
 */
export async function compressImage(file, maxWidth = 1400, quality = 0.85) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("读取图片失败"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("图片格式不支持"));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxWidth || height > maxWidth) {
          if (width >= height) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          } else {
            width = Math.round((width * maxWidth) / height);
            height = maxWidth;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            if (!blob) return reject(new Error("图片压缩失败"));
            resolve({ blob, dataUrl: canvas.toDataURL("image/jpeg", quality) });
          },
          "image/jpeg",
          quality
        );
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

// 本地 IndexedDB 工具（未配置 Supabase 时的本地预览存储）
function openLocalDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function localPut(record) {
  const db = await openLocalDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function localGetAll() {
  const db = await openLocalDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => {
      const list = req.result || [];
      list.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      resolve(list);
    };
    req.onerror = () => reject(req.error);
  });
}

async function localDelete(id) {
  const db = await openLocalDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export class SharedTreeStorage {
  constructor(config) {
    this.config = config || {};
    const url = (this.config.SUPABASE_URL || "").trim();
    const key = (this.config.SUPABASE_ANON_KEY || "").trim();
    this.isCloud = Boolean(url && key && window.supabase);
    this.client = this.isCloud ? window.supabase.createClient(url, key) : null;
  }

  /**
   * 拉取所有共享照片
   */
  async fetchAllPhotos() {
    if (this.isCloud) {
      const { data, error } = await this.client
        .from("tree_photos")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) {
        throw new Error(`加载照片失败：${error.message}`);
      }
      return Array.isArray(data) ? data : [];
    } else {
      return await localGetAll();
    }
  }

  /**
   * 上传一张或多张照片
   */
  async uploadPhotos(files) {
    const maxW = this.config.MAX_IMAGE_WIDTH || 1400;
    const quality = this.config.IMAGE_QUALITY || 0.85;
    const uploaded = [];

    for (const file of files) {
      const { blob, dataUrl } = await compressImage(file, maxW, quality);
      const id = randomId();
      const createdAt = new Date().toISOString();

      if (this.isCloud) {
        const storagePath = `photos/${id}.jpg`;
        const { error: uploadErr } = await this.client.storage
          .from(BUCKET_NAME)
          .upload(storagePath, blob, {
            contentType: "image/jpeg",
            upsert: false,
          });
        if (uploadErr) {
          throw new Error(`图片上传失败：${uploadErr.message}`);
        }

        const { data: pubData } = this.client.storage.from(BUCKET_NAME).getPublicUrl(storagePath);
        const photoUrl = pubData.publicUrl;

        const { error: insertErr } = await this.client.from("tree_photos").insert({
          id,
          storage_path: storagePath,
          photo_url: photoUrl,
        });
        if (insertErr) {
          throw new Error(`保存照片记录失败：${insertErr.message}`);
        }

        uploaded.push({
          id,
          storage_path: storagePath,
          photo_url: photoUrl,
          created_at: createdAt,
        });
      } else {
        const record = {
          id,
          storage_path: "",
          photo_url: dataUrl,
          created_at: createdAt,
        };
        await localPut(record);
        uploaded.push(record);
      }
    }

    return uploaded;
  }

  /**
   * 删除照片
   */
  async deletePhoto(photo) {
    if (this.isCloud) {
      const { error } = await this.client.from("tree_photos").delete().eq("id", photo.id);
      if (error) {
        throw new Error(`删除失败：${error.message}`);
      }
      if (photo.storage_path) {
        await this.client.storage.from(BUCKET_NAME).remove([photo.storage_path]).catch(() => {});
      }
    } else {
      await localDelete(photo.id);
    }
  }
}
