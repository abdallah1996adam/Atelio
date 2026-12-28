"use client";

import { useCallback, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { toast } from "sonner";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
);

const BUCKET = "workspace-images";
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

interface UseImageAttachmentOptions {
  userId: string;
  workspaceId: string | null;
}

/**
 * Handles reference images (screenshots, mockups) attached to a prompt:
 * validates them, uploads to our storage bucket and exposes the public URL
 * that both the chat history and the Gemini route consume.
 */
export function useImageAttachment({
  userId,
  workspaceId,
}: UseImageAttachmentOptions) {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const attach = useCallback(
    async (file: File): Promise<string | null> => {
      if (!file.type.startsWith("image/")) {
        toast.error("Only image files can be attached.");
        return null;
      }
      if (file.size > MAX_IMAGE_BYTES) {
        toast.error("Image is too large — 8 MB maximum.");
        return null;
      }

      setIsUploading(true);
      try {
        const extension = file.name.split(".").pop()?.toLowerCase() || "png";
        const path = `${userId}/${workspaceId ?? "new"}/${Date.now()}.${extension}`;

        const { error } = await supabase.storage
          .from(BUCKET)
          .upload(path, file, { upsert: true, contentType: file.type });
        if (error) throw error;

        const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
        setImageUrl(data.publicUrl);
        return data.publicUrl;
      } catch (error) {
        console.error("Image upload failed:", error);
        toast.error("Could not upload the image. Please try again.");
        return null;
      } finally {
        setIsUploading(false);
      }
    },
    [userId, workspaceId],
  );

  const clear = useCallback(() => setImageUrl(null), []);

  return { imageUrl, setImageUrl, isUploading, attach, clear };
}
