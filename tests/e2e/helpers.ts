import { expect, type Page } from "@playwright/test";

/** Starts a fresh guest design and waits until the editor is ready. */
export async function openNewDesign(page: Page): Promise<void> {
  await page.goto("/");
  await page.getByRole("link", { name: "Start a new design" }).click();
  await expect(page).toHaveURL(/\/studio\/[0-9a-f-]{36}$/);
  await openPanel(page, "Templates");
  await expect(page.getByRole("button", { name: "T-shirt", exact: true })).toBeEnabled();
}

/** Opens a studio side panel (leaves it open if it already is). */
export async function openPanel(page: Page, name: string): Promise<void> {
  const button = page
    .getByRole("navigation", { name: "Studio panels" })
    .getByRole("button", { name, exact: true });
  if ((await button.getAttribute("aria-pressed")) !== "true") await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
}

/** Adds a T-shirt from the Templates panel. */
export async function addTShirt(page: Page): Promise<void> {
  await openPanel(page, "Templates");
  await page.getByRole("button", { name: "T-shirt", exact: true }).click();
  await expect(page.getByRole("button", { name: "Undo" })).toBeEnabled();
}

export const saveStatus = (page: Page) =>
  page.getByRole("status").filter({ hasText: /Saved|Saving|Unsaved/ });
