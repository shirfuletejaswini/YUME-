import type { SupabaseClient } from "@supabase/supabase-js";

import {
  createBlobUrlCache,
  type ImageLibrary,
  resolveUrls,
  type StoredImage,
  type StoredImageInfo,
} from "@/features/editor/lib/uploads/image-store";
import { RASTER_MIME_TYPES } from "@/features/editor/lib/uploads/validate";

const BUCKET = "uploads";
const NAME_MAX_LENGTH = 120;
/** Signed URLs for the uploads panel previews. */
const PREVIEW_URL_SECONDS = 60 * 60;
const LIST_LIMIT = 200;

interface AssetRow {
  id: string;
  name: string;
  width: number;
  height: number;
  created_at: string;
}

export interface CloudImageLibrary extends ImageLibrary {
  /** Copies an image from this browser into the account, keeping its id. */
  importImage(image: StoredImage): Promise<void>;
}

/** Where an image is stored: one folder per user. */
export function uploadPath(userId: string, imageId: string): string {
  return `${userId}/${imageId}`;
}

function assertRasterType(mimeType: string): void {
  if (!(RASTER_MIME_TYPES as readonly string[]).includes(mimeType)) {
    throw new Error(`Unsupported image type: ${mimeType}`);
  }
}

/**
 * Uploaded images kept in a Supabase account: files in the private `uploads`
 * bucket and a `user_assets` row each. Images are downloaded and shown through
 * blob URLs, so the canvas never loads cross-origin pixels (which would block
 * thumbnails and the eyedropper).
 */
export function createCloudImageLibrary(
  supabase: SupabaseClient,
  userId: string,
): CloudImageLibrary {
  const urls = createBlobUrlCache();
  const bucket = () => supabase.storage.from(BUCKET);

  const store = async (
    id: string,
    image: Pick<StoredImage, "name" | "width" | "height" | "blob" | "mimeType">,
    { replace }: { replace: boolean },
  ) => {
    assertRasterType(image.mimeType);
    const path = uploadPath(userId, id);
    const { error: uploadError } = await bucket().upload(path, image.blob, {
      contentType: image.mimeType,
      upsert: replace,
    });
    if (uploadError) throw uploadError;

    const { error } = await supabase.from("user_assets").upsert(
      {
        id,
        name: image.name.slice(0, NAME_MAX_LENGTH) || "Image",
        mime_type: image.mimeType,
        width: image.width,
        height: image.height,
        bytes: image.blob.size,
      },
      { onConflict: "id", ignoreDuplicates: true },
    );
    if (error) {
      if (!replace) await bucket().remove([path]);
      throw error;
    }
  };

  const getUrl = async (id: string): Promise<string | null> => {
    const cached = urls.get(id);
    if (cached) return cached;
    const { data, error } = await bucket().download(uploadPath(userId, id));
    if (error || !data) return null;
    return urls.for(id, data);
  };

  return {
    async save(image) {
      const id = crypto.randomUUID();
      await store(id, image, { replace: false });
      return { id, url: urls.for(id, image.blob) };
    },

    getUrl,

    getUrls(ids) {
      return resolveUrls(ids, getUrl);
    },

    async list() {
      const { data, error } = await supabase
        .from("user_assets")
        .select("id, name, width, height, created_at")
        .order("created_at", { ascending: false })
        .limit(LIST_LIMIT)
        .returns<AssetRow[]>();
      if (error) throw error;

      const unsigned = data.filter((row) => !urls.get(row.id));
      const signed = new Map<string, string>();
      if (unsigned.length > 0) {
        const { data: links, error: signError } = await bucket().createSignedUrls(
          unsigned.map((row) => uploadPath(userId, row.id)),
          PREVIEW_URL_SECONDS,
        );
        if (signError) throw signError;
        links.forEach((link, index) => {
          if (link.signedUrl && !link.error)
            signed.set(unsigned[index].id, link.signedUrl);
        });
      }

      return data.flatMap((row): StoredImageInfo[] => {
        const url = urls.get(row.id) ?? signed.get(row.id);
        if (!url) return [];
        return [
          {
            id: row.id,
            name: row.name,
            width: row.width,
            height: row.height,
            createdAt: new Date(row.created_at).toISOString(),
            url,
          },
        ];
      });
    },

    async importImage(image) {
      // Replacing is safe: the id is the image's own, so a retried import
      // overwrites only its own earlier copy.
      await store(image.id, image, { replace: true });
    },
  };
}
