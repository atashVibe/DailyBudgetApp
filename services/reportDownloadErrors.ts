export class ReportDownloadError extends Error {
  readonly stage: "download" | "save";
  readonly status?: number;
  constructor(stage: "download" | "save", status?: number) {
    super("The report download could not be completed.");
    this.name = "ReportDownloadError";
    this.stage = stage;
    this.status = status;
  }
}

export function reportDownloadMessage(error: unknown): string {
  if (error instanceof ReportDownloadError) {
    if (error.stage === "save")
      return "The PDF downloaded, but could not be saved or shared on this device. Please retry.";
    if (error.status === 401)
      return "Your sign-in expired. Sign in again to download the PDF.";
    if (error.status === 403 || error.status === 409)
      return "Your family access changed. Reopen the report and retry.";
    if (error.status === 422)
      return "Review the entries in this report, then retry the download.";
    if (error.status && error.status >= 500)
      return "The report could not be prepared. Please retry.";
  }
  return "Could not download the PDF. Check your connection and retry.";
}
