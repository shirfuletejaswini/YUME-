import { expect, test } from "@playwright/test";

import { addTShirt, openNewDesign, openPanel, saveStatus } from "./helpers";

test("a guest designs, the design saves, and it is there after a reload", async ({
  page,
}) => {
  await openNewDesign(page);
  await addTShirt(page);

  const name = page.getByRole("textbox", { name: "Design name" });
  await name.fill("Summer tee");
  await name.press("Enter");
  await expect(saveStatus(page)).toHaveText("Saved");

  await page.reload();
  await expect(page.getByRole("textbox", { name: "Design name" })).toHaveValue(
    "Summer tee",
  );
  await openPanel(page, "Layers");
  await expect(page.getByRole("list", { name: "Layers" })).toContainText("T-shirt 1");

  // Guest designs are listed on the home page.
  await page.goto("/");
  await expect(page.getByRole("link", { name: /Summer tee/ })).toBeVisible();
});

test("undo and redo", async ({ page }) => {
  await openNewDesign(page);
  await addTShirt(page);
  await openPanel(page, "Layers");
  const layers = page.getByRole("complementary", { name: "Layers" });
  await expect(layers).toContainText("T-shirt 1");

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(layers).toContainText("No layers yet");
  await page.getByRole("button", { name: "Redo" }).click();
  await expect(layers).toContainText("T-shirt 1");
});

test("exports a PNG and a spec sheet", async ({ page }) => {
  await openNewDesign(page);
  await addTShirt(page);
  const name = page.getByRole("textbox", { name: "Design name" });
  await name.fill("Linen shirt");
  await name.press("Enter");

  await page.getByRole("button", { name: "Export" }).click();
  await page.getByRole("menuitem", { name: "PNG image…" }).click();
  await expect(page.getByRole("dialog", { name: "Export as PNG" })).toBeVisible();
  const [png] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download PNG" }).click(),
  ]);
  // The dialog defaults to 2× and the front view.
  expect(png.suggestedFilename()).toBe("linen-shirt-front@2x.png");
  await expect(page.getByRole("dialog")).toBeHidden();

  await page.getByRole("button", { name: "Export" }).click();
  const [pdf] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("menuitem", { name: "Spec sheet (PDF)" }).click(),
  ]);
  expect(pdf.suggestedFilename()).toBe("linen-shirt-spec-sheet.pdf");
  const head = await pdf
    .createReadStream()
    .then(
      (stream) =>
        new Promise<string>((resolve) =>
          stream.once("data", (chunk) => resolve(String(chunk).slice(0, 5))),
        ),
    );
  expect(head).toBe("%PDF-");
});

test("sharing asks a guest to sign in", async ({ page }) => {
  await openNewDesign(page);
  await page.getByRole("button", { name: "Share" }).click();
  const dialog = page.getByRole("dialog", { name: "Share needs an account" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("link", { name: "Sign in" })).toBeVisible();
});

test("a missing share link explains itself", async ({ page }) => {
  await page.goto("/d/AAAAAAAAAAAAAAAA");
  await expect(page.getByText("This link isn't available")).toBeVisible();
});
