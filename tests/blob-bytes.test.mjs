import test from "node:test";
import assert from "node:assert/strict";
import { readBlobFileData } from "../services/blobFileData.ts";
import {
  ReportDownloadError,
  reportDownloadMessage,
} from "../services/reportDownloadErrors.ts";

const payload = Uint8Array.from([
  0x25, 0x50, 0x44, 0x46, 0, 0x80, 0xff, 13, 10,
]);
test("browser Blob bytes retain binary data", async () => {
  assert.deepEqual((await readBlobFileData(new Blob([payload]))).data, payload);
});
test("React Native Blob without arrayBuffer uses FileReader and retains every byte", async () => {
  const previous = globalThis.FileReader;
  const blob = { size: payload.length, type: "application/pdf" };
  let reads = 0;
  globalThis.FileReader = class {
    result = null;
    readAsDataURL(value) {
      assert.equal(value, blob);
      reads++;
      queueMicrotask(() => {
        this.result = `data:application/pdf;base64,${Buffer.from(payload).toString("base64")}`;
        this.onload();
      });
    }
  };
  try {
    assert.equal(typeof blob.arrayBuffer, "undefined");
    const result = await readBlobFileData(blob);
    assert.equal(result.encoding, "base64");
    assert.deepEqual(
      Uint8Array.from(Buffer.from(result.data, result.encoding)),
      payload,
    );
    assert.equal(reads, 1);
  } finally {
    globalThis.FileReader = previous;
  }
});
test("native read failures and aborts reject with a safe error instead of writing partial bytes", async () => {
  const previous = globalThis.FileReader;
  try {
    for (const event of ["onerror", "onabort"]) {
      globalThis.FileReader = class {
        readAsDataURL() {
          queueMicrotask(() => this[event]());
        }
      };
      await assert.rejects(
        () => readBlobFileData({}),
        /file could not be read/,
      );
    }
    globalThis.FileReader = class {
      result = "invalid binary result";
      readAsDataURL() {
        queueMicrotask(() => this.onload());
      }
    };
    await assert.rejects(() => readBlobFileData({}), /file could not be read/);
  } finally {
    globalThis.FileReader = previous;
  }
});
test("report errors distinguish native saving from network and actual authorization failures", () => {
  assert.match(
    reportDownloadMessage(new ReportDownloadError("save")),
    /saved or shared/,
  );
  assert.doesNotMatch(
    reportDownloadMessage(new ReportDownloadError("save")),
    /connection|family/,
  );
  assert.match(
    reportDownloadMessage(new ReportDownloadError("download", 401)),
    /sign-in expired/,
  );
  for (const status of [403, 409])
    assert.match(
      reportDownloadMessage(new ReportDownloadError("download", status)),
      /family access/,
    );
  assert.match(
    reportDownloadMessage(new ReportDownloadError("download", 422)),
    /entries/,
  );
  assert.match(
    reportDownloadMessage(new ReportDownloadError("download", 500)),
    /prepared/,
  );
  assert.match(
    reportDownloadMessage(new ReportDownloadError("download")),
    /connection/,
  );
  assert.doesNotMatch(
    reportDownloadMessage(new Error("private-provider-details")),
    /private-provider-details/,
  );
});
