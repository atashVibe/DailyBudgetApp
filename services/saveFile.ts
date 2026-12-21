import * as Crypto from "expo-crypto";
import { Platform } from "react-native";
import { readBlobFileData } from "./blobFileData";

function nativeFailure(
  stage: "load" | "availability" | "read" | "create" | "write" | "share",
  error: unknown,
) {
  const code = (error as { code?: unknown })?.code;
  return Object.assign(
    new Error("The file could not be saved or shared on this device."),
    {
      fileSaveStage: stage,
      nativeCode:
        typeof code === "string" && /^[A-Z_]+$/.test(code) ? code : undefined,
    },
  );
}

export async function saveGeneratedFile(
  bytes: Blob,
  filename: string,
  mime: string,
  view: boolean,
  openedWindow?: Window | null,
  dialogTitle?: string,
  canSave?: () => boolean,
) {
  const check = () => {
    if (canSave && !canSave())
      throw new Error(
        "The report selection or account changed. Reopen the report before downloading.",
      );
  };
  check();
  if (Platform.OS === "web") {
    const url = URL.createObjectURL(bytes);
    if (view && openedWindow) openedWindow.location.href = url;
    else {
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.click();
    }
    setTimeout(() => URL.revokeObjectURL(url), 5 * 60000);
    return;
  }
  let filesystem: typeof import("expo-file-system"),
    sharing: typeof import("expo-sharing");
  try {
    // Load native SDKs only on the native save path. Synchronous Metro requires
    // also work in isolated fixtures without fetching separate dev bundles.
    filesystem = require("expo-file-system");
    sharing = require("expo-sharing");
  } catch (error) {
    throw nativeFailure("load", error);
  }
  const { File, Paths } = filesystem;
  let available;
  try {
    available = await sharing.isAvailableAsync();
  } catch (error) {
    throw nativeFailure("availability", error);
  }
  if (!available)
    throw Object.assign(
      new Error("File sharing is unavailable on this device."),
      { fileSaveStage: "availability" },
    );
  let contents;
  try {
    contents = await readBlobFileData(bytes);
  } catch (error) {
    throw nativeFailure("read", error);
  }
  check();
  const safeName = filename.replace(/[\\/\u0000-\u001f]/g, "_");
  let file: import("expo-file-system").File;
  try {
    file = new File(Paths.cache, `${Crypto.randomUUID()}-${safeName}`);
  } catch (error) {
    throw nativeFailure("create", error);
  }
  try {
    file.write(
      contents.data,
      contents.encoding ? { encoding: contents.encoding } : undefined,
    );
  } catch (error) {
    throw nativeFailure("write", error);
  }
  try {
    await sharing.shareAsync(file.uri, {
      mimeType: mime,
      dialogTitle:
        dialogTitle ||
        (view ? "View original receipt" : "Save original receipt"),
    });
  } catch (error) {
    throw nativeFailure("share", error);
  }
}
