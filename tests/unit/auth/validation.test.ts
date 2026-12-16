import { describe, expect, it } from "vitest";

import { describeAuthError } from "@/features/auth/auth-errors";
import { isAccountPath, isGuestOnlyPath } from "@/features/auth/routes";
import {
  newPasswordSchema,
  safeNextPath,
  signUpSchema,
  validateForm,
} from "@/features/auth/validation";

describe("sign-in form validation", () => {
  it("normalizes the email and checks the password length", () => {
    const valid = validateForm(signUpSchema, {
      displayName: "  Ada  ",
      email: " Ada@Example.COM ",
      password: "long enough",
    });
    expect(valid.data).toEqual({
      displayName: "Ada",
      email: "ada@example.com",
      password: "long enough",
    });

    const invalid = validateForm(signUpSchema, {
      displayName: "",
      email: "not an email",
      password: "short",
    });
    expect(invalid.errors).toEqual({
      email: "Enter a valid email address",
      password: "Use at least 8 characters",
    });
  });

  it("requires the repeated password to match", () => {
    expect(
      validateForm(newPasswordSchema, { password: "password1", confirm: "password2" })
        .errors,
    ).toEqual({ confirm: "The passwords don't match" });
  });
});

describe("redirects after sign-in", () => {
  it("only follows paths on this site", () => {
    expect(safeNextPath("/studio/abc?x=1", "/dashboard")).toBe("/studio/abc?x=1");
    expect(safeNextPath(null, "/dashboard")).toBe("/dashboard");
    expect(safeNextPath("https://evil.example", "/dashboard")).toBe("/dashboard");
    expect(safeNextPath("//evil.example", "/dashboard")).toBe("/dashboard");
    expect(safeNextPath("/\\evil.example", "/dashboard")).toBe("/dashboard");
  });

  it("knows which pages need an account", () => {
    expect(isAccountPath("/dashboard")).toBe(true);
    expect(isAccountPath("/settings/anything")).toBe(true);
    expect(isAccountPath("/dashboarding")).toBe(false);
    expect(isAccountPath("/studio/new")).toBe(false);
    expect(isGuestOnlyPath("/login")).toBe(true);
    expect(isGuestOnlyPath("/reset-password")).toBe(false);
  });
});

describe("auth error messages", () => {
  it("explains known errors without showing server text", () => {
    expect(describeAuthError({ code: "invalid_credentials" })).toMatch(/don't match/);
    expect(describeAuthError({ status: 429 })).toMatch(/Too many attempts/);
    expect(describeAuthError({ message: "Failed to fetch" })).toMatch(/connection/);
    expect(describeAuthError({ code: "mystery", message: "SQL details" })).toBe(
      "Something went wrong. Please try again.",
    );
  });
});
