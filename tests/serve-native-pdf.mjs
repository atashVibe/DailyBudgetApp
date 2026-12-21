// Synthetic PDF delivery to a task-owned emulator via adb reverse only.
import { createServer } from "node:http";
import { createHash } from "node:crypto";
import { renderBusinessTaxPdf } from "../functions/src/business-tax-summary-pdf.mjs";
const bytes = await renderBusinessTaxPdf({
  areaName: "Synthetic business شرکت 123",
  familyName: "Native download test - synthetic data",
  year: 2026,
  generatedAt: "2026-12-21T00:00:00.000Z",
  recordedIncome: 1000,
  cashback: 0,
  grossExpenses: 150,
  refunds: 20,
  netExpenses: 130,
  undatedEntries: 0,
  categories: [{ name: "Office supplies", amount: 150 }],
});
const manifest = {
  bytes: bytes.length,
  sha256: createHash("sha256").update(bytes).digest("hex"),
  base64: Buffer.from(bytes).toString("base64"),
};
const server = createServer((req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.url === "/report.pdf") {
    res.setHeader("Content-Type", "application/pdf");
    res.end(bytes);
  } else if (req.url === "/manifest") {
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(manifest));
  } else {
    res.writeHead(404);
    res.end();
  }
});
server.listen(8793, "127.0.0.1", () =>
  console.log("Synthetic native PDF fixture server ready on loopback."),
);
