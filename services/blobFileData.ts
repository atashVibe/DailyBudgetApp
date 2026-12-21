type FileData =
  | { data: Uint8Array; encoding?: undefined }
  | { data: string; encoding: "base64" };

// Native Blob lacks arrayBuffer(); FileReader's data URL can be written by
// expo-file-system as binary base64 without assuming browser-only Blob APIs.
export async function readBlobFileData(blob: Blob): Promise<FileData> {
  if (typeof blob.arrayBuffer === "function")
    return { data: new Uint8Array(await blob.arrayBuffer()) };
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    const failed = () =>
      reject(new Error("The file could not be read on this device."));
    reader.onerror = failed;
    reader.onabort = failed;
    reader.onload = () => {
      if (typeof reader.result !== "string") return failed();
      const comma = reader.result.indexOf(",");
      if (comma < 0 || !reader.result.slice(0, comma).endsWith(";base64"))
        return failed();
      resolve({ data: reader.result.slice(comma + 1), encoding: "base64" });
    };
    reader.readAsDataURL(blob);
  });
}
