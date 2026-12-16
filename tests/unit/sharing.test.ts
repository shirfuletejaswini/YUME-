import { describe, expect, it } from "vitest";

import { profileSchema, usernameSchema } from "@/features/auth/validation";
import {
  createShareSlug,
  isShareSlug,
  nextShareSettings,
  SHARE_SLUG_LENGTH,
  shareUrl,
} from "@/features/sharing/sharing";

describe("share links", () => {
  it("creates unguessable slugs in the allowed format", () => {
    const slugs = new Set(Array.from({ length: 200 }, () => createShareSlug()));
    expect(slugs.size).toBe(200);
    for (const slug of slugs) {
      expect(slug).toHaveLength(SHARE_SLUG_LENGTH);
      expect(isShareSlug(slug)).toBe(true);
    }
  });

  it("skips random bytes that would bias the alphabet", () => {
    // 250 is above the cut-off and must be skipped; 0 maps to "A", 61 to "9".
    const bytes = [250, 0, 61, ...Array.from({ length: 30 }, () => 1)];
    const slug = createShareSlug((array) => {
      array.set(bytes.slice(0, array.length));
      return array;
    });
    expect(slug.slice(0, 3)).toBe("A9B");
  });

  it("rejects junk slugs before asking the server", () => {
    expect(isShareSlug("short")).toBe(false);
    expect(isShareSlug("has-dashes-in-it-")).toBe(false);
    expect(shareUrl("https://yume.app", "abc")).toBe("https://yume.app/d/abc");
  });
});

describe("share switches", () => {
  const off = { isPublic: false, inPortfolio: false, slug: null };
  const slug = () => "NewSlug123456789";

  it("creates a slug the first time the link is turned on, then keeps it", () => {
    const on = nextShareSettings(off, { isPublic: true }, slug);
    expect(on).toEqual({ isPublic: true, inPortfolio: false, slug: "NewSlug123456789" });
    const offAgain = nextShareSettings(on, { isPublic: false }, () => "Other");
    expect(offAgain.slug).toBe("NewSlug123456789");
  });

  it("turns the link on for portfolio designs, and off together", () => {
    const shown = nextShareSettings(off, { inPortfolio: true }, slug);
    expect(shown).toMatchObject({ isPublic: true, inPortfolio: true });
    expect(nextShareSettings(shown, { isPublic: false }, slug)).toMatchObject({
      isPublic: false,
      inPortfolio: false,
    });
    expect(nextShareSettings(shown, { inPortfolio: false }, slug)).toMatchObject({
      isPublic: true,
      inPortfolio: false,
    });
  });
});

describe("usernames", () => {
  it("accepts lowercase handles and an empty value", () => {
    expect(usernameSchema.parse("  Ada_Studio ")).toBe("ada_studio");
    expect(usernameSchema.parse("")).toBe("");
    expect(usernameSchema.safeParse("ab").success).toBe(false);
    expect(usernameSchema.safeParse("no spaces").success).toBe(false);
    expect(usernameSchema.safeParse("x".repeat(31)).success).toBe(false);
    expect(profileSchema.parse({ displayName: " Ada ", username: "ada" })).toEqual({
      displayName: "Ada",
      username: "ada",
    });
  });
});
