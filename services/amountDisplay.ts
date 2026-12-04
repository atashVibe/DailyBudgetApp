export function amountDisplayLayout(value: string, width: number) {
  const available = Math.max(20, width - 60);
  const characters = Math.max(4, value.length);
  const fontSize = Math.min(
    34,
    Math.max(16, Math.floor(available / (characters * 0.74))),
  );
  const lines = Math.max(
    1,
    Math.ceil((characters * fontSize * 0.74) / available),
  );
  const lineHeight = Math.ceil(fontSize * 1.24);
  return {
    fontSize,
    lineHeight,
    height: Math.max(48, lines * lineHeight + 4),
  };
}
export function formatEnteredAmount(value: string) {
  if (!value || !/^\d+(?:\.\d{0,2})?$/.test(value)) return value;
  const [whole, fraction = ""] = value.split(".");
  return `${whole.replace(/^0+(?=\d)/, "")}.${fraction.padEnd(2, "0")}`;
}
