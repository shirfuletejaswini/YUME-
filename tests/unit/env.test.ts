import { describe, expect, it } from "vitest";

import { parseSupabaseEnv } from "@/lib/env";

const validKey = "sb_publishable_0123456789abcdefghij";

describe("parseSupabaseEnv", () => {
  it("returns null when Supabase is not configured (guest mode)", () => {
    expect(parseSupabaseEnv({ url: undefined, publishableKey: undefined })).toBeNull();
    expect(parseSupabaseEnv({ url: "  ", publishableKey: "" })).toBeNull();
  });

  it("returns trimmed values when fully configured", () => {
    expect(
      parseSupabaseEnv({
        url: " https://abc.supabase.co ",
        publishableKey: ` ${validKey} `,
      }),
    ).toEqual({ url: "https://abc.supabase.co", publishableKey: validKey });
  });

  it("throws when only one value is set", () => {
    expect(() =>
      parseSupabaseEnv({ url: "https://abc.supabase.co", publishableKey: undefined }),
    ).toThrow(/publishableKey/);
    expect(() => parseSupabaseEnv({ url: undefined, publishableKey: validKey })).toThrow(
      /url/,
    );
  });

  it("rejects malformed or non-http URLs", () => {
    expect(() =>
      parseSupabaseEnv({ url: "not a url", publishableKey: validKey }),
    ).toThrow();
    expect(() =>
      parseSupabaseEnv({ url: "javascript:alert(1)", publishableKey: validKey }),
    ).toThrow();
  });
});
