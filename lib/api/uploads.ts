"use client";

import { getSupabaseClient } from "@/lib/auth/supabase";
import { canonicalSupabaseUrl } from "@/lib/media";

/** Public Supabase Storage bucket for club logos, event images and gallery photos. */
const BUCKET = "campus-images";
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

/**
 * Uploads an image and returns its public URL, which is then saved in the
 * existing logoUrl / imageUrl fields (the backend only ever sees a URL).
 * Storage policy: a signed-in user may only write under a folder named after their user id.
 */
export async function uploadImage(file: File): Promise<string> {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
    throw new Error("Please choose a JPG, PNG, WebP or GIF image.");
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error("That image is larger than 5 MB. Please choose a smaller one.");
  }

  const supabase = getSupabaseClient();
  const { data: sessionData } = await supabase.auth.getSession();
  const userId = sessionData.session?.user.id;
  if (!userId) throw new Error("Your session has expired. Please sign in again.");

  const ext = (file.name.split(".").pop() || file.type.split("/")[1] || "jpg").toLowerCase();
  const path = `${userId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
    contentType: file.type,
    cacheControl: "31536000",
    upsert: false,
  });
  if (error) throw new Error(`Upload failed: ${error.message}`);

  // Save the real Supabase address; pages show it through the proxy via mediaUrl().
  return canonicalSupabaseUrl(supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl);
}
