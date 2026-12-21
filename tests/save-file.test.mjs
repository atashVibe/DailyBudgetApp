import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import { readBlobFileData } from "../services/blobFileData.ts";

// Evaluate the actual shared module, replacing only native/browser SDK edges.
// The separate Android fixture exercises those real SDKs and the share sheet.
const source = readFileSync(
  new URL("../services/saveFile.ts", import.meta.url),
  "utf8",
);
const code = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText;
function harness(platform = "android", available = true) {
  const events = [],
    exported = {};
  const context = {
    exports: exported,
    Uint8Array,
    Promise,
    Error,
    setTimeout: () => 0,
    URL: { createObjectURL: () => "blob:test-only", revokeObjectURL() {} },
    document: {
      createElement: () => ({ click: () => events.push("browser-download") }),
    },
    require(name) {
      if (name === "expo-crypto") return { randomUUID: () => "test-only" };
      if (name === "react-native") return { Platform: { OS: platform } };
      if (name === "./blobFileData") return { readBlobFileData };
      if (name === "expo-file-system")
        return {
          Paths: { cache: "test-cache" },
          File: class {
            constructor() {
              this.uri = "file://test-only/report.pdf";
              events.push("create");
            }
            write(data, options) {
              events.push({
                bytes:
                  options?.encoding === "base64"
                    ? Buffer.from(data, "base64")
                    : Buffer.from(data),
              });
            }
          },
        };
      if (name === "expo-sharing")
        return {
          isAvailableAsync: async () => available,
          shareAsync: async (uri, options) => events.push({ share: options }),
        };
      throw new Error("Unexpected SDK import");
    },
  };
  vm.runInNewContext(code, context);
  return { save: exported.saveGeneratedFile, events };
}
test("native Blob without arrayBuffer writes binary PDF and opens the share sheet with its PDF MIME type", async () => {
  const previous = globalThis.FileReader;
  const bytes = Buffer.from([0x25, 0x50, 0x44, 0x46, 0, 0xff, 0x80]);
  globalThis.FileReader = class {
    readAsDataURL() {
      this.result = `data:application/pdf;base64,${bytes.toString("base64")}`;
      queueMicrotask(() => this.onload());
    }
  };
  try {
    const h = harness();
    await h.save(
      { size: bytes.length, type: "application/pdf" },
      "report.pdf",
      "application/pdf",
      false,
      undefined,
      "Save business tax summary",
      () => true,
    );
    assert.deepEqual(h.events[1].bytes, bytes);
    assert.equal(h.events[2].share.mimeType, "application/pdf");
    assert.equal(h.events[2].share.dialogTitle, "Save business tax summary");
  } finally {
    globalThis.FileReader = previous;
  }
});
test("leaving during native FileReader preparation creates no file and opens no share sheet", async () => {
  const previous = globalThis.FileReader;
  let current = true;
  globalThis.FileReader = class {
    readAsDataURL() {
      queueMicrotask(() => {
        current = false;
        this.result = "data:application/pdf;base64,JVBERg==";
        this.onload();
      });
    }
  };
  try {
    const h = harness();
    await assert.rejects(
      () =>
        h.save(
          {},
          "report.pdf",
          "application/pdf",
          false,
          undefined,
          undefined,
          () => current,
        ),
      /changed/,
    );
    assert.deepEqual(h.events, []);
  } finally {
    globalThis.FileReader = previous;
  }
});
test("leaving during Blob arrayBuffer preparation also creates no file", async () => {
  const h = harness();
  let current = true;
  await assert.rejects(
    () =>
      h.save(
        {
          arrayBuffer: async () => {
            current = false;
            return new ArrayBuffer(1);
          },
        },
        "report.pdf",
        "application/pdf",
        false,
        undefined,
        undefined,
        () => current,
      ),
    /changed/,
  );
  assert.deepEqual(h.events, []);
});
test("existing native receipt saving retains bytes and original view/save dialog titles", async () => {
  for (const view of [false, true]) {
    const h = harness("ios");
    await h.save(
      new Blob(["original receipt"]),
      "receipt.pdf",
      "application/pdf",
      view,
    );
    assert.equal(h.events[1].bytes.toString(), "original receipt");
    assert.equal(
      h.events[2].share.dialogTitle,
      view ? "View original receipt" : "Save original receipt",
    );
  }
});
test("unavailable sharing creates no temporary file", async () => {
  const h = harness("android", false);
  await assert.rejects(
    () => h.save(new Blob(["pdf"]), "report.pdf", "application/pdf", false),
    /sharing is unavailable/,
  );
  assert.deepEqual(h.events, []);
});
test("web download uses its existing browser path without native SDKs", async () => {
  const h = harness("web");
  await h.save(new Blob(["pdf"]), "report.pdf", "application/pdf", false);
  assert.deepEqual(h.events, ["browser-download"]);
});
