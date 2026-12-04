/** SalesContracts.RevisionView: never infer cause from a human-readable note. */
export function supplementOfRevision(revision: {
  changeCause?: string | null;
  supplementNumber?: string | null;
}): string | null {
  return revision.changeCause === "SUPPLEMENT" ? (revision.supplementNumber ?? "") : null;
}
