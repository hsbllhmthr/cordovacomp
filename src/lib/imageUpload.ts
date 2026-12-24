import { isSupabaseConfigured, supabase } from './supabase';

export interface ProcessedImageResult {
  url: string;
  sizeKb: number;
  width: number;
  height: number;
  storage: 'supabase' | 'local';
}

const STORAGE_BUCKET = 'cms-media';

/**
 * Compresses & resizes a user-selected image file client-side (WebP/JPEG).
 * When Supabase is configured, uploads the compressed Blob to Supabase Storage
 * (`cms-media`) and returns the public CDN URL; otherwise returns a compact data URL.
 */
export async function processUploadedImage(
  file: File,
  options: { maxWidth?: number; quality?: number; folder?: 'articles' | 'categories' } = {}
): Promise<ProcessedImageResult> {
  const { maxWidth = 1200, quality = 0.82, folder = 'articles' } = options;

  if (!file.type.startsWith('image/')) {
    throw new Error('File harus berupa gambar (JPG, PNG, atau WebP).');
  }

  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Ukuran gambar terlalu besar (maksimal 10 MB).');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Format gambar tidak dapat diproses.'));
    el.src = rawDataUrl;
  });

  const scale = img.width > maxWidth ? maxWidth / img.width : 1;
  const targetWidth = Math.max(1, Math.round(img.width * scale));
  const targetHeight = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser tidak mendukung pemrosesan gambar.');
  }

  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  // Prefer WebP for smaller size, fallback to JPEG if browser lacks WebP encoding
  let mimeType = 'image/webp';
  let outputUrl = canvas.toDataURL(mimeType, quality);
  if (!outputUrl.startsWith('data:image/webp')) {
    mimeType = 'image/jpeg';
    outputUrl = canvas.toDataURL(mimeType, quality);
  }

  const approxBytes = Math.round((outputUrl.length * 3) / 4);
  const sizeKb = Math.max(1, Math.round(approxBytes / 1024));

  // If Supabase is active, upload compressed Blob to Storage bucket `cms-media`
  if (isSupabaseConfigured && supabase) {
    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), mimeType, quality)
      );

      if (blob) {
        const ext = mimeType === 'image/webp' ? 'webp' : 'jpg';
        const rand = Math.random().toString(36).slice(2, 8);
        const filePath = `${folder}/${Date.now()}-${rand}.${ext}`;

        const { error: uploadError } = await supabase.storage
          .from(STORAGE_BUCKET)
          .upload(filePath, blob, {
            contentType: mimeType,
            cacheControl: '31536000',
            upsert: false,
          });

        if (!uploadError) {
          const { data: publicData } = supabase.storage
            .from(STORAGE_BUCKET)
            .getPublicUrl(filePath);

          if (publicData?.publicUrl) {
            return {
              url: publicData.publicUrl,
              sizeKb: Math.max(1, Math.round(blob.size / 1024)),
              width: targetWidth,
              height: targetHeight,
              storage: 'supabase',
            };
          }
        }
      }
    } catch {
      // Fallback gracefully to local compressed data URL if bucket/network is unavailable
    }
  }

  return {
    url: outputUrl,
    sizeKb,
    width: targetWidth,
    height: targetHeight,
    storage: 'local',
  };
}
