/** Where each fee of a quote stands in its table: under the goods it is charged for, not in a list of its own. Pure. */

export const skuKey = (sku: string | null | undefined): string => sku?.trim().toUpperCase() ?? "";

export interface FeePlaces {
  /** Index of a line → the indexes of the fees standing under it, in the fees' own order. */
  ofLine: ReadonlyMap<number, readonly number[]>;
  /** Fees of no line of the quote (a fee of the whole order, a SKU no longer on it): after the last line. */
  rest: readonly number[];
}

/**
 * A fee names a SKU (14 BR-17, BR-20): it goes under the FIRST line of that SKU, so a SKU standing on two lines does not
 * show its plate fee twice. What matches no line comes in `rest`. `hidden`: a line taken off a supplement, not on the page
 * any more; a fee charged for it alone goes with it, as in the save.
 */
export function feePlaces(
  lines: readonly { sku?: string | null }[],
  fees: readonly { sku?: string | null }[],
  hidden: (index: number) => boolean = () => false,
): FeePlaces {
  const firstLine = new Map<string, number>();
  const takenOff = new Set<string>();
  lines.forEach((line, index) => {
    const key = skuKey(line.sku);
    if (key === "") return;
    if (hidden(index)) takenOff.add(key);
    else if (!firstLine.has(key)) firstLine.set(key, index);
  });
  const ofLine = new Map<number, number[]>();
  const rest: number[] = [];
  fees.forEach((fee, index) => {
    const key = skuKey(fee.sku);
    const line = firstLine.get(key);
    if (line !== undefined) ofLine.set(line, [...(ofLine.get(line) ?? []), index]);
    else if (!takenOff.has(key)) rest.push(index);
  });
  return { ofLine, rest };
}
