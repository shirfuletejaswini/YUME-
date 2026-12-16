/**
 * Uploaded images are stored once in the local image store. Designs (and every
 * undo snapshot) only keep a short reference such as "yume-image:<id>", which
 * is swapped for a real URL when a canvas is loaded. Pure, so it can be tested.
 */

export const IMAGE_REF_PREFIX = "yume-image:";

type JsonObject = Record<string, unknown>;

const isImage = (object: JsonObject) =>
  typeof object.type === "string" && object.type.toLowerCase() === "image";

function mapObjects(objects: unknown, fn: (object: JsonObject) => JsonObject): unknown {
  if (!Array.isArray(objects)) return objects;
  return objects.map((item) => {
    if (!item || typeof item !== "object") return item;
    const object = fn(item as JsonObject);
    return "objects" in object
      ? { ...object, objects: mapObjects(object.objects, fn) }
      : object;
  });
}

/** Replaces the `src` of stored images with their reference. */
export function toImageRefs<T extends { objects: unknown }>(json: T): T {
  return {
    ...json,
    objects: mapObjects(json.objects, (object) =>
      isImage(object) && typeof object.imageId === "string"
        ? { ...object, src: `${IMAGE_REF_PREFIX}${object.imageId}` }
        : object,
    ),
  };
}

/** Ids of all stored images a canvas refers to. */
export function collectImageIds(json: { objects: unknown }): string[] {
  const ids = new Set<string>();
  mapObjects(json.objects, (object) => {
    if (
      isImage(object) &&
      typeof object.src === "string" &&
      object.src.startsWith(IMAGE_REF_PREFIX)
    ) {
      ids.add(object.src.slice(IMAGE_REF_PREFIX.length));
    }
    return object;
  });
  return [...ids];
}

/** Swaps references for URLs; missing images get `fallback`. */
export function resolveImageRefs<T extends { objects: unknown }>(
  json: T,
  urls: ReadonlyMap<string, string>,
  fallback: string,
): T {
  return {
    ...json,
    objects: mapObjects(json.objects, (object) => {
      if (!isImage(object) || typeof object.src !== "string") return object;
      if (!object.src.startsWith(IMAGE_REF_PREFIX)) return object;
      const id = object.src.slice(IMAGE_REF_PREFIX.length);
      return { ...object, src: urls.get(id) ?? fallback };
    }),
  };
}
