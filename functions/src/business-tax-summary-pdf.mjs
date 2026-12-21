import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { PDFDocument, PDFHexString, PDFName, PDFOperator, rgb } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import sharp from "sharp";

const names = [
  "NotoSans-Regular.ttf",
  "NotoSans-Bold.ttf",
  "NotoSansArabic-Regular.ttf",
  "NotoSansHebrew-Regular.ttf",
];
const fontUrls = names.map(
  (name) => new URL(`../assets/fonts/${name}`, import.meta.url),
);
const fontPaths = fontUrls.map((url) => fileURLToPath(url));
const fontBytes = Promise.all(fontUrls.map((url) => readFile(url)));
let readyPango;
const ink = rgb(17 / 255, 24 / 255, 39 / 255),
  muted = rgb(107 / 255, 114 / 255, 128 / 255),
  teal = rgb(15 / 255, 157 / 255, 136 / 255),
  line = rgb(229 / 255, 231 / 255, 235 / 255);
const money = (n) =>
  n.toLocaleString("en-US", { style: "currency", currency: "USD" });
const escape = (text) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const rtl = (text) => /[\u0590-\u08ff]/.test(text);
const clean = (value) =>
  String(value).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");

export async function renderBusinessTaxPdf(summary) {
  const bytes = await fontBytes,
    doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const regular = await doc.embedFont(bytes[0], { subset: true }),
    bold = await doc.embedFont(bytes[1], { subset: true });
  const supported = new Set(
    bytes.flatMap((b) => fontkit.create(b).characterSet),
  );
  const latin = new Set(regular.getCharacterSet());
  doc.setTitle(`Business Tax Summary - ${summary.year}`);
  doc.setAuthor("Family Budget");
  doc.setSubject("Financial summary for CPA review - not a tax return");
  doc.setCreationDate(new Date(summary.generatedAt));
  async function block(value, size, width, weight = false) {
    const text = clean(value),
      font = weight ? bold : regular;
    if (text.length > 2000)
      throw new Error("A saved name is too long to fit the report.");
    for (const c of text)
      if (
        !/\s|[\u200c-\u200f\u202a-\u202e\u2066-\u2069]/u.test(c) &&
        !supported.has(c.codePointAt(0))
      )
        throw new Error(
          "A saved name uses a character unavailable in the report fonts.",
        );
    if (
      rtl(text) ||
      [...text].some((c) => !latin.has(c.codePointAt(0)) && !/\s/u.test(c))
    ) {
      // Pango supplies bidi ordering and shaping for mixed RTL names/numbers.
      // Existing sharp is used only for these high-resolution name labels.
      readyPango ||= (async () => {
        for (let i = 0; i < fontPaths.length; i++)
          await sharp({
            text: {
              text: ".",
              font: [
                "Noto Sans",
                "Noto Sans Bold",
                "Noto Sans Arabic",
                "Noto Sans Hebrew",
              ][i],
              fontfile: fontPaths[i],
              dpi: 72,
              rgba: true,
            },
          })
            .png()
            .toBuffer();
      })();
      await readyPango;
      const result = await sharp({
        text: {
          text: escape(text),
          font: `Noto Sans Arabic,Noto Sans Hebrew,Noto Sans ${size}`,
          fontfile: fontPaths[2],
          width: Math.ceil(width * 4),
          dpi: 288,
          rgba: true,
          wrap: "word-char",
          align: rtl(text) ? "right" : "left",
        },
      })
        .png()
        .toBuffer({ resolveWithObject: true });
      const image = await doc.embedPng(result.data),
        height = result.info.height / 4;
      if (height > 520)
        throw new Error("A saved name is too long to fit the report.");
      return {
        height: Math.max(size + 3, height + 3),
        draw(page, x, y) {
          // Preserve logical Unicode for readers supporting marked ActualText.
          page.pushOperators(
            PDFOperator.of("BDC", [
              PDFName.of("Span"),
              doc.context.obj({ ActualText: PDFHexString.fromText(text) }),
            ]),
          );
          page.drawText(".", {
            x,
            y: y - size,
            font: regular,
            size,
            opacity: 0,
          });
          page.drawImage(image, {
            x,
            y: y - height,
            width: result.info.width / 4,
            height,
          });
          page.pushOperators(PDFOperator.of("EMC"));
        },
      };
    }
    const lines = [];
    let current = "";
    for (const word of text.split(/\s+/u)) {
      const next = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(next, size) <= width) {
        current = next;
        continue;
      }
      if (current) {
        lines.push(current);
        current = "";
      }
      for (const char of word) {
        if (current && font.widthOfTextAtSize(current + char, size) > width) {
          lines.push(current);
          current = "";
        }
        current += char;
      }
    }
    if (current || !lines.length) lines.push(current);
    if (lines.length * (size + 4) > 520)
      throw new Error("A saved name is too long to fit the report.");
    return {
      height: lines.length * (size + 4),
      draw(page, x, y) {
        lines.forEach((value, i) =>
          page.drawText(value, {
            x,
            y: y - size - i * (size + 4),
            font,
            size,
            color: ink,
          }),
        );
      },
    };
  }
  const margin = 44,
    width = 524;
  let page, y;
  const text = (value, x, top, size = 11, weight = false, color = ink) =>
    page.drawText(value, {
      x,
      y: top - size,
      font: weight ? bold : regular,
      size,
      color,
    });
  const amount = (value, top, weight = false) => {
    const valueText = money(value),
      size = 11,
      font = weight ? bold : regular;
    text(
      valueText,
      568 - font.widthOfTextAtSize(valueText, size),
      top,
      size,
      weight,
    );
  };
  async function newPage(first = false) {
    page = doc.addPage([612, 792]);
    y = 750;
    text("Family Budget", margin, y, 13, true, teal);
    y -= 26;
    text("Business Tax Summary", margin, y, first ? 22 : 17, true);
    y -= first ? 35 : 28;
    const area = await block(summary.areaName, 12, width);
    area.draw(page, margin, y);
    y -= area.height + 5;
    const family = await block(summary.familyName, 10, width);
    family.draw(page, margin, y);
    y -= family.height + 5;
    if (y < 240)
      throw new Error("The saved names are too long to fit the report header.");
    text(
      `Tax year ${summary.year}  |  Jan 1 - Dec 31, ${summary.year}`,
      margin,
      y,
      10,
      false,
      muted,
    );
    y -= 20;
    if (first) {
      text(
        `Generated ${summary.generatedAt.slice(0, 16).replace("T", " ")} UTC`,
        margin,
        y,
        9,
        false,
        muted,
      );
      y -= 24;
    }
    page.drawLine({
      start: { x: margin, y: y + 5 },
      end: { x: 568, y: y + 5 },
      color: line,
      thickness: 0.8,
    });
  }
  async function ensure(height) {
    if (y - height < 90) await newPage();
    if (y - height < 90)
      throw new Error("The saved text is too long to fit the report page.");
  }
  async function row(label, value, weight = false) {
    const labelBlock = await block(label, 11, width - 130, weight);
    await ensure(labelBlock.height + 12);
    labelBlock.draw(page, margin, y);
    amount(value, y, weight);
    y -= labelBlock.height + 12;
  }
  await newPage(true);
  await row("Recorded income", summary.recordedIncome, true);
  if (summary.cashback)
    await row("Cashback (recorded separately)", summary.cashback);
  y -= 8;
  async function tableHeading() {
    await ensure(42);
    text("Expense categories", margin, y, 13, true);
    y -= 24;
    text("Category", margin, y, 9, true, muted);
    text("Amount", 528, y, 9, true, muted);
    y -= 20;
  }
  await tableHeading();
  if (!summary.categories.length) {
    text(
      "No expense entries recorded for this area and year.",
      margin,
      y,
      10,
      false,
      muted,
    );
    y -= 30;
  }
  for (const category of summary.categories) {
    const label = await block(
      category.name + (category.qualifier ? ` (${category.qualifier})` : ""),
      10.5,
      width - 130,
    );
    if (y - label.height - 7 < 90) {
      await newPage();
      await tableHeading();
    }
    if (y - label.height - 7 < 90)
      throw new Error("A saved name is too long to fit the report page.");
    label.draw(page, margin, y);
    amount(category.amount, y);
    y -= label.height + 3;
  }
  await ensure(summary.refunds ? 110 : 55);
  page.drawLine({
    start: { x: margin, y: y + 3 },
    end: { x: 568, y: y + 3 },
    color: line,
    thickness: 0.8,
  });
  y -= 12;
  await row(
    summary.refunds ? "Expenses before refunds" : "Total expenses",
    summary.grossExpenses,
    true,
  );
  if (summary.refunds) {
    await row("Refunds", -summary.refunds);
    await row("Net expenses", summary.netExpenses, true);
  }
  if (summary.undatedEntries) {
    await ensure(46);
    const notice = await block(
      `${summary.undatedEntries} entries without valid dates were excluded. Review your entries before using this summary.`,
      9,
      width,
    );
    notice.draw(page, margin, y);
    y -= notice.height + 12;
  }
  const pages = doc.getPages();
  for (let index = 0; index < pages.length; index++) {
    const p = pages[index];
    p.drawLine({
      start: { x: margin, y: 66 },
      end: { x: 568, y: 66 },
      color: line,
      thickness: 0.6,
    });
    p.drawText("Financial summary for CPA review - not a tax return.", {
      x: margin,
      y: 49,
      font: regular,
      size: 8.5,
      color: muted,
    });
    p.drawText(
      "Based only on recorded transactions in the selected budget area.",
      { x: margin, y: 35, font: regular, size: 8, color: muted },
    );
    const label = `${index + 1} / ${pages.length}`;
    p.drawText(label, {
      x: 568 - regular.widthOfTextAtSize(label, 8),
      y: 35,
      font: regular,
      size: 8,
      color: muted,
    });
  }
  return doc.save();
}
