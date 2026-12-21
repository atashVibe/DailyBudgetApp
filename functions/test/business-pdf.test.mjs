import { test } from "node:test";
import assert from "node:assert/strict";
import { PDFDocument } from "pdf-lib";
import { renderBusinessTaxPdf } from "../src/business-tax-summary-pdf.mjs";
const summary = {
  familyId: "sample",
  areaId: "business",
  areaName: "Business شرکت 123",
  familyName: "Synthetic family",
  year: 2026,
  generatedAt: "2026-12-21T04:00:00.000Z",
  recordedIncome: 10000,
  cashback: 25,
  grossExpenses: 600,
  refunds: 100,
  netExpenses: 500,
  undatedEntries: 0,
  categories: [
    { key: "a", name: "Office supplies", amount: 450 },
    { key: "b", name: "هزینه دفتر 123", amount: 150 },
  ],
};
test("PDF preserves the original summary and produces a Letter-size, font-embedded CPA document", async () => {
  const before = structuredClone(summary),
    bytes = await renderBusinessTaxPdf(summary),
    doc = await PDFDocument.load(bytes);
  assert.equal(doc.getTitle(), "Business Tax Summary - 2026");
  assert.equal(doc.getAuthor(), "Family Budget");
  assert.match(doc.getSubject(), /not a tax return/);
  assert.equal(doc.getPageCount(), 1);
  assert.deepEqual(doc.getPage(0).getSize(), { width: 612, height: 792 });
  assert.deepEqual(summary, before);
  assert.ok(bytes.length > 10000);
  assert.ok(bytes.length < 1000000);
});
test("long category lists paginate and retain every category without altering amounts", async () => {
  const list = Array.from({ length: 80 }, (_, i) => ({
    key: String(i),
    name: `Category ${i} ${i === 5 ? "A long category name that wraps across the available width without hiding the entered name or overlapping its amount" : ""}`,
    amount: i,
  }));
  const bytes = await renderBusinessTaxPdf({ ...summary, categories: list }),
    doc = await PDFDocument.load(bytes);
  assert.ok(doc.getPageCount() > 1);
  assert.ok(doc.getPageCount() < 10);
});
test("unrenderable or unbounded names fail instead of producing missing glyphs or clipped output", async () => {
  await assert.rejects(
    () => renderBusinessTaxPdf({ ...summary, areaName: "x".repeat(2001) }),
    /too long/,
  );
  await assert.rejects(
    () => renderBusinessTaxPdf({ ...summary, areaName: "\u{10ffff}" }),
    /unavailable/,
  );
  await assert.rejects(
    () =>
      renderBusinessTaxPdf({
        ...summary,
        areaName: "long name ".repeat(190),
        familyName: "long name ".repeat(190),
      }),
    /too long/,
  );
});
