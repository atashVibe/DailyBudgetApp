// Real native fetch/Blob, filesystem and Android share sheet. Synthetic PDF only;
// no Firebase initialization, credentials, production data or SDK mocks.
import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { registerRootComponent } from "expo";
import { File, Paths } from "expo-file-system";
import Text from "../app/components/common/AppText";
import PrimaryButton from "../app/components/common/PrimaryButton";
import { saveGeneratedFile } from "../services/saveFile";

const origin = "http://127.0.0.1:8793";
const filename = "family-budget-native-download-test.pdf";
function PdfFixture() {
  const [message, setMessage] = useState("Ready for native PDF test"),
    [busy, setBusy] = useState(false);
  const runTest = useCallback(async () => {
    setBusy(true);
    let blob: Blob | undefined;
    let stage = "download";
    try {
      const manifest = await (await fetch(`${origin}/manifest`)).json();
      const response = await fetch(`${origin}/report.pdf`);
      if (!response.ok) throw new Error("Fixture response failed.");
      blob = await response.blob();
      const before = new Set(Paths.cache.list().map((file) => file.uri));
      setMessage(`Native Blob.arrayBuffer: ${typeof blob.arrayBuffer}`);
      stage = "save or share";
      await saveGeneratedFile(
        blob,
        filename,
        "application/pdf",
        false,
        undefined,
        "Save business tax summary",
        () => true,
      );
      stage = "file verification";
      const created = Paths.cache
        .list()
        .filter(
          (file) => !before.has(file.uri) && file.name.endsWith(filename),
        );
      stage = `file discovery (${created.length})`;
      if (created.length !== 1 || !(created[0] instanceof File))
        throw new Error("Expected one new PDF file.");
      const file = created[0];
      stage = "file byte reading";
      const bytes = file.bytesSync();
      stage = `file length (${bytes.length}/${manifest.bytes})`;
      if (bytes.length !== manifest.bytes)
        throw new Error("Fixture byte length mismatch.");
      stage = "file binary comparison";
      if (file.base64Sync() !== manifest.base64)
        throw new Error("PDF bytes did not match the downloaded original.");
      file.delete();
      setMessage("PASS: PDF saved byte-for-byte and Android share completed");
    } catch (error) {
      const diagnostic = error as {
        fileSaveStage?: string;
        nativeCode?: string;
      };
      setMessage(
        error instanceof TypeError && error.message.includes("arrayBuffer")
          ? "FAILED: native Blob has no arrayBuffer method"
          : `FAILED: native PDF ${diagnostic.fileSaveStage || stage} ${diagnostic.nativeCode || ""}`,
      );
    } finally {
      setBusy(false);
    }
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => {
      void runTest();
    }, 1500);
    return () => clearTimeout(timer);
  }, [runTest]);
  return (
    <View style={{ padding: 20, paddingTop: 70, gap: 18 }}>
      <Text>Family Budget native PDF verification</Text>
      <Text accessibilityLiveRegion="polite">{message}</Text>
      <PrimaryButton
        title="Download test PDF"
        loading={busy}
        onPress={runTest}
      />
    </View>
  );
}
registerRootComponent(PdfFixture);
