// Standalone demo builds embed the same local examples used by the gallery.
const embedded: Record<string, string> = JSON.parse(
  document.getElementById("long-demo-assets")?.textContent || "{}",
);
export const logo = embedded.logo ?? "/logo.svg";
export const photoUrl = (id: string) =>
  embedded[id] ?? "/previews/" + id + ".webp";
