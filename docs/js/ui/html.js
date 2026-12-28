/** Escape values that may be derived from user input before inserting them into HTML. */
export function escapeHtml(value) {
    return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");
}
export function errorMessage(error) {
    return error instanceof Error ? error.message : String(error);
}
