type NativeBackActions = {
  dismissUi: () => boolean;
  atDashboard: () => boolean;
  inDrawer: () => boolean;
  canGoBack: () => boolean;
  goBack: () => void;
  goToDashboard: () => void;
};

export function hasDrawerBackHistory(history: readonly unknown[] | undefined) {
  const entries = (history || []).filter((entry): entry is { type: string } =>
    Boolean(entry && typeof entry === "object" && "type" in entry),
  );
  return (
    entries.some((entry) => entry.type === "drawer") ||
    entries.filter((entry) => entry.type === "route").length > 1
  );
}

// Own Back throughout the signed-in drawer; never delegate to an auth/exit path.
export function handleNativeBack(actions: NativeBackActions) {
  if (actions.dismissUi() || actions.atDashboard()) return true;
  if (!actions.inDrawer()) return false;
  if (actions.canGoBack()) actions.goBack();
  else actions.goToDashboard();
  return true;
}
