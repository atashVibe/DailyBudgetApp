type Layer = { dismiss: () => void | boolean; priority: number; order: number };

// Ephemeral presentation only: no form values, auth state or stored data.
export class UiBackStack {
  private layers = new Map<symbol, Layer>();
  private order = 0;
  add(dismiss: Layer["dismiss"], priority = 10) {
    const id = Symbol("ui-back-layer");
    this.layers.set(id, { dismiss, priority, order: ++this.order });
    return () => {
      this.layers.delete(id);
    };
  }
  dismissTop() {
    const entry = [...this.layers].sort(
      (a, b) => b[1].priority - a[1].priority || b[1].order - a[1].order,
    )[0];
    if (!entry) return false;
    const [id, layer] = entry;
    this.layers.delete(id);
    if (layer.dismiss() === false) this.layers.set(id, layer);
    return true;
  }
  collapseSections() {
    for (const [id, layer] of [...this.layers].sort(
      (a, b) => b[1].priority - a[1].priority || b[1].order - a[1].order,
    )) {
      if (layer.priority >= 100) continue;
      this.layers.delete(id);
      if (layer.dismiss() === false) this.layers.set(id, layer);
    }
  }
}
export const uiBackStack = new UiBackStack();
