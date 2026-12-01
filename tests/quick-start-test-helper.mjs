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
