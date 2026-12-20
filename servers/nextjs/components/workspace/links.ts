/**
 * Hub link shared by every workspace surface. The landing hub lives on :3000
 * (see F:\program\landing\server.py); override with NEXT_PUBLIC_HUB_URL if the
 * hub moves.
 */
export const HUB_URL =
  process.env.NEXT_PUBLIC_HUB_URL?.trim() || "http://localhost:3000/";

export function presentationEditorHref(
  presentation: { id: string; type?: string | null; generation_mode?: string | null },
  extra?: Record<string, string>,
) {
  const type =
    presentation.type === "smart" || presentation.generation_mode === "smart"
      ? "smart"
      : "standard";
  const params = new URLSearchParams({ id: presentation.id, type });
  if (extra) {
    for (const [key, value] of Object.entries(extra)) params.set(key, value);
  }
  return `/presentation?${params.toString()}`;
}
