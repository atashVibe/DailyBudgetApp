// Existing workflows exercise the real Skip action. Dedicated guide tests remove
// this handler to verify every step, persistence and reopening without a bypass.
export async function dismissQuickStartAutomatically(page) {
  await page.addLocatorHandler(
    page.getByRole("dialog", { name: "Welcome to Family Budget", exact: true }),
    async (dialog) => {
      await dialog
        .getByRole("button", { name: "Skip guide", exact: true })
        .click();
    },
  );
}

export async function openDashboardExtras(page) {
  const toggle = page.getByRole("button", {
    name: "Note and recurring",
    exact: true,
  });
  if ((await toggle.getAttribute("aria-expanded")) !== "true")
    await toggle.click();
}
