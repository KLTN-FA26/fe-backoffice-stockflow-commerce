/** Owner decision 2026-12-05: every design must be approved before quoting. Frontend only. */
export function quoteDesignsApproved(request: {
  approvedCount?: number | null;
  lineCount?: number | null;
  lines: readonly { designStatus: string | null }[];
}): boolean {
  const total = request.lineCount ?? request.lines.length;
  const approved =
    request.approvedCount ??
    request.lines.filter((line) => line.designStatus === "APPROVED").length;
  return (
    total > 0 &&
    approved === total &&
    request.lines.every((line) => line.designStatus === "APPROVED")
  );
}
