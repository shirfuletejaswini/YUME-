import { readFileSync } from "node:fs";
import { join } from "node:path";

import { expect, type Page, test } from "@playwright/test";

import { addTShirt, openNewDesign, openPanel } from "./helpers";

const axeSource = readFileSync(
  join(process.cwd(), "node_modules/axe-core/axe.min.js"),
  "utf8",
);

interface Violation {
  id: string;
  impact: string | null;
  help: string;
  nodes: { target: string[] }[];
}

/** Runs axe on the page and returns serious and critical WCAG A/AA problems. */
async function seriousViolations(page: Page): Promise<string[]> {
  // Fading elements would be measured mid-fade, with too little contrast.
  await page.waitForFunction(() =>
    document.getAnimations().every((animation) => animation.playState !== "running"),
  );
  await page.addScriptTag({ content: axeSource });
  const violations = await page.evaluate(async () => {
    const axe = (
      window as unknown as {
        axe: { run: (...args: unknown[]) => Promise<{ violations: Violation[] }> };
      }
    ).axe;
    const result = await axe.run(document, {
      runOnly: {
        type: "tag",
        values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
      },
    });
    return result.violations;
  });
  return violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map(
      (v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(" ")).join(", ")})`,
    );
}

const pages = [
  { name: "home", path: "/", ready: "Start a new design" },
  { name: "sign in", path: "/login", ready: "Sign in" },
  { name: "sign up", path: "/signup", ready: "Create account" },
  { name: "forgot password", path: "/forgot-password", ready: "reset" },
  {
    name: "missing share link",
    path: "/d/AAAAAAAAAAAAAAAA",
    ready: "This link isn't available",
  },
  { name: "missing portfolio", path: "/u/nobody_here", ready: "portfolio" },
];

for (const { name, path, ready } of pages) {
  test(`${name} page has no serious accessibility problems`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByText(ready, { exact: false }).first()).toBeVisible();
    expect(await seriousViolations(page)).toEqual([]);
  });
}

test("studio has no serious accessibility problems", async ({ page }) => {
  await openNewDesign(page);
  // A selected garment shows its color, fabric and opacity controls.
  await addTShirt(page);
  expect(await seriousViolations(page)).toEqual([]);

  for (const panel of ["Parts", "Fabrics", "Elements", "Uploads", "Layers"]) {
    await openPanel(page, panel);
    expect(await seriousViolations(page), `${panel} panel`).toEqual([]);
  }

  await page.getByRole("button", { name: "Export" }).click();
  await page.getByRole("menuitem", { name: "PNG image…" }).click();
  await expect(page.getByRole("dialog", { name: "Export as PNG" })).toBeVisible();
  expect(await seriousViolations(page), "export dialog").toEqual([]);
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Share" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(await seriousViolations(page), "share dialog").toEqual([]);
});
