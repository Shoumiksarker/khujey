import type { SupabaseClient } from '@supabase/supabase-js';

export const ITEM_IMAGES_BUCKET = 'item-images';
export const MAX_ITEM_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_ITEM_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

const MIME_TO_EXTENSION: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/**
 * Resolves an item image URL or storage path for display.
 */
export function resolveItemImage(path?: string): string {
  if (!path || path.trim() === '') {
    return '';
  }

  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (supabaseUrl) {
    return `${supabaseUrl}/storage/v1/object/public/${ITEM_IMAGES_BUCKET}/${path}`;
  }

  return path;
}

/**
 * Validates an item image File before uploading to Supabase Storage.
 * Returns a human-readable error message or null if valid.
 */
export function validateItemImageFile(file: File): string | null {
  if (!ALLOWED_ITEM_IMAGE_TYPES.includes(file.type as (typeof ALLOWED_ITEM_IMAGE_TYPES)[number])) {
    return 'Unsupported file type. Please select a JPG, PNG, or WEBP image.';
  }

  if (file.size <= 0) {
    return 'The selected image file is empty.';
  }

  if (file.size > MAX_ITEM_IMAGE_SIZE_BYTES) {
    return 'Image file size must be 5 MB or less.';
  }

  return null;
}

/**
 * Builds a unique storage path scoped to the authenticated user's ID.
 * Never trusts the original filename from the user's device.
 */
export function buildItemImagePath(userId: string, file: File): string {
  const ext = MIME_TO_EXTENSION[file.type] || 'jpg';
  const uniqueId =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

  return `${userId}/${uniqueId}.${ext}`;
}

/**
 * Uploads an item image to the `item-images` Supabase Storage bucket
 * under the user's unique folder and returns its public URL and storage path.
 */
export async function uploadItemImage(
  supabase: SupabaseClient,
  userId: string,
  file: File
): Promise<{ publicUrl: string | null; storagePath: string | null; error: string | null }> {
  const validationError = validateItemImageFile(file);
  if (validationError) {
    return { publicUrl: null, storagePath: null, error: validationError };
  }

  const storagePath = buildItemImagePath(userId, file);

  const { error: uploadError } = await supabase.storage
    .from(ITEM_IMAGES_BUCKET)
    .upload(storagePath, file, {
      cacheControl: '3600',
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    return {
      publicUrl: null,
      storagePath: null,
      error: uploadError.message || 'Failed to upload image.',
    };
  }

  const { data } = supabase.storage
    .from(ITEM_IMAGES_BUCKET)
    .getPublicUrl(storagePath);

  if (!data?.publicUrl) {
    await deleteItemImage(supabase, storagePath);
    return {
      publicUrl: null,
      storagePath: null,
      error: 'Could not retrieve uploaded image URL.',
    };
  }

  return {
    publicUrl: data.publicUrl,
    storagePath,
    error: null,
  };
}

/**
 * Best-effort cleanup of an uploaded item image (e.g. if DB insert fails afterward).
 */
export async function deleteItemImage(
  supabase: SupabaseClient,
  storagePath: string
): Promise<void> {
  try {
    await supabase.storage.from(ITEM_IMAGES_BUCKET).remove([storagePath]);
  } catch {
    // Ignore cleanup errors so original DB error can still be surfaced cleanly
  }
}
