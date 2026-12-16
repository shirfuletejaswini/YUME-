import { expect, test } from "@playwright/test";

import { addTShirt, openNewDesign } from "./helpers";

test.describe("touchscreen", () => {
  test.skip(({ hasTouch }) => !hasTouch, "Needs a touchscreen");

  test("two fingers pinch-zoom the canvas without editing the design", async ({
    page,
  }) => {
    await openNewDesign(page);
    await addTShirt(page);
    await page.keyboard.press("Escape");

    const zoom = page.getByRole("button", { name: /^Zoom level/ });
    const before = await zoom.getAttribute("aria-label");
    const box = (await page
      .getByRole("application", { name: "Design canvas" })
      .boundingBox())!;
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;

    // Playwright's touchscreen only taps, so send raw touches over CDP.
    const cdp = await page.context().newCDPSession(page);
    const touch = (
      type: "touchStart" | "touchMove" | "touchEnd",
      spread: number | null,
    ) =>
      cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints:
          spread === null
            ? []
            : [
                { x: cx - spread, y: cy, id: 1 },
                { x: cx + spread, y: cy, id: 2 },
              ],
      });
    await touch("touchStart", 40);
    for (let spread = 50; spread <= 160; spread += 10) await touch("touchMove", spread);
    await touch("touchEnd", null);

    await expect(zoom).not.toHaveAttribute("aria-label", before!);
    const percent = (label: string | null) => Number(label?.match(/(\d+)%/)?.[1]);
    expect(percent(await zoom.getAttribute("aria-label"))).toBeGreaterThan(
      percent(before) * 2,
    );
    // The pinch neither selected nor changed anything.
    await expect(page.getByRole("complementary", { name: "Properties" })).toContainText(
      "Artboard",
    );
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
  });
});
