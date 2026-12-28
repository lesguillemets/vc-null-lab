/** Escape values that may be derived from user input before inserting them into HTML. */
export function escapeHtml(value: unknown): string {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
