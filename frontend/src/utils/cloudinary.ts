/**
 * Cloudinary image upload utility
 */

export const CLOUDINARY_CLOUD_NAME = 'i7mccbnx';
export const CLOUDINARY_UPLOAD_PRESET = 'careconnect_avatars';

export interface CloudinaryUploadResponse {
  secure_url: string;
  public_id: string;
  format: string;
  width: number;
  height: number;
  bytes: number;
}

/**
 * Uploads an image file directly to Cloudinary using an unsigned upload preset.
 * @param file The image File object to upload
 * @returns Promise resolving to the secure Cloudinary image URL
 */
export async function uploadToCloudinary(file: File): Promise<string> {
  if (!file) {
    throw new Error('No file provided for upload.');
  }

  if (!file.type.startsWith('image/')) {
    throw new Error('Please select a valid image file (JPG, PNG, WebP, etc.).');
  }

  // 10MB limit
  const MAX_SIZE_BYTES = 10 * 1024 * 1024;
  if (file.size > MAX_SIZE_BYTES) {
    throw new Error('Image size exceeds 10MB limit. Please choose a smaller photo.');
  }

  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`,
    {
      method: 'POST',
      body: formData,
    }
  );

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const errorMsg =
      data?.error?.message ||
      `Upload failed (${response.status}: ${response.statusText})`;
    throw new Error(errorMsg);
  }

  if (!data.secure_url) {
    throw new Error('No secure URL returned by Cloudinary.');
  }

  return data.secure_url;
}

/**
 * Rewrites a Cloudinary image URL to serve auto-format (WebP/AVIF), auto-quality,
 * and face/subject-centered resized dimensions. Non-Cloudinary URLs are returned unchanged.
 */
export function optimizeCloudinaryUrl(url?: string, width = 400): string {
  if (!url) return '';
  const marker = '/image/upload/';
  if (!url.includes('res.cloudinary.com') || !url.includes(marker)) {
    return url;
  }

  const [prefix, rest] = url.split(marker);
  if (!rest || rest.startsWith('f_auto') || rest.includes('/f_auto')) {
    return url;
  }

  return `${prefix}${marker}f_auto,q_auto,w_${width},c_fill,g_auto/${rest}`;
}

/**
 * Uploads an image or PDF verification document directly to Cloudinary.
 */
export async function uploadDocumentToCloudinary(file: File): Promise<string> {
  if (!file) {
    throw new Error('No file provided for upload.');
  }

  const isSupported = file.type.startsWith('image/') || file.type === 'application/pdf';
  if (!isSupported) {
    throw new Error('Please select a valid image (JPG, PNG, WebP) or PDF file.');
  }

  const MAX_SIZE_BYTES = 10 * 1024 * 1024;
  if (file.size > MAX_SIZE_BYTES) {
    throw new Error('File size exceeds 10MB limit. Please upload a smaller file.');
  }

  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/auto/upload`,
    {
      method: 'POST',
      body: formData,
    }
  );

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const errorMsg =
      data?.error?.message ||
      `Upload failed (${response.status}: ${response.statusText})`;
    throw new Error(errorMsg);
  }

  if (!data.secure_url) {
    throw new Error('No secure URL returned by Cloudinary.');
  }

  return data.secure_url;
}
