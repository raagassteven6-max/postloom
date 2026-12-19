export type SourcePreviewIdentity = { id: string };

export function chooseSourcePreviewId(
  rows: SourcePreviewIdentity[],
  preferredId: string,
  currentId: string,
): string {
  if (preferredId === "__clear__") return "";
  if (preferredId && rows.some((row) => row.id === preferredId)) return preferredId;
  return rows.some((row) => row.id === currentId) ? currentId : rows[0]?.id ?? "";
}

export function isCurrentSourcePreviewRequest(
  requestedId: string,
  currentId: string,
  effectActive: boolean,
): boolean {
  return effectActive && requestedId !== "" && requestedId === currentId;
}
