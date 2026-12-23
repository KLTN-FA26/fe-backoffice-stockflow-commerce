"use client";

import { COSTING_LABELS } from "@/constants/labels-cost-pricing";
import { PRINT_LAYOUT_LABELS } from "@/constants/labels-design-sales";
import { PLATE_WORK_LABELS } from "@/constants/labels-plate-work";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";
import { DetailPanel, Fact, FactGrid } from "@/components/shared/DetailPanel";
import { rowFillSpans } from "@/components/shared/ObjectPage";
import { StatusTag } from "@/components/shared/StatusTag";

import { MONO } from "../shared";
import { batchCartonsText, cartonSizeText, inksText, volumeText, weightText } from "./facts-format";

import type { ReactNode } from "react";
import type { CostingFactsLine } from "../../types";

const I = COSTING_LABELS.line;
const SUB = "text-ink-tertiary block text-xs font-normal";
const LINK = "text-accent-text block font-medium hover:underline";

function PlateFee({ plateSet }: { plateSet: NonNullable<CostingFactsLine["plateSet"]> }) {
  return (
    <>
      {plateSet.plateCost == null ? (
        <span className="text-warning-ink">{PLATE_WORK_LABELS.noPrice}</span>
      ) : (
        formatMoney(plateSet.plateCost, "VND")
      )}
      <span className={SUB}>
        {I.plateReuse[plateSet.plateReuse] ?? plateSet.plateReuse}
        {plateSet.holder ? ` · ${plateSet.holder.name}` : ""}
      </span>
      {plateSet.expired && <StatusTag tone="danger">{I.plateExpired}</StatusTag>}
    </>
  );
}

/**
 * The facts of a line that have a value, in reading order (no empty fact). Short values flow in the grid's four columns -
 * none takes a row alone; only the warehouses' list (names and addresses) spans the row, last.
 */
function factsOf(line: CostingFactsLine): { label: string; value: ReactNode; wide?: boolean }[] {
  const product = [line.productName, line.variantName].filter(Boolean).join(" · ");
  const facts: { label: string; value: ReactNode; wide?: boolean }[] = [];
  const add = (label: string, value: ReactNode, wide = false) => facts.push({ label, value, wide });
  if (product || line.material)
    add(
      I.product,
      <>
        {product}
        {line.material && <span className={SUB}>{line.material}</span>}
      </>,
    );
  if (line.printMethodName) add(I.method, line.printMethodName);
  if (line.layout) add(I.layout, PRINT_LAYOUT_LABELS[line.layout] ?? line.layout);
  if (line.colourCount != null) add(I.colours, formatNumber(line.colourCount));
  if (line.plateCount != null) add(I.plates, formatNumber(line.plateCount));
  if (line.inks.length > 0) add(I.inks, inksText(line.inks));
  if (line.plateSet) add(I.plateFee, <PlateFee plateSet={line.plateSet} />);
  add(I.perCarton, formatNumber(line.unitsPerCarton));
  add(I.cartons, formatNumber(line.cartons));
  add(I.units, formatNumber(line.totalUnits));
  if (line.carton) {
    add(I.carton, <span className={MONO}>{cartonSizeText(line.carton)}</span>);
    add(I.cartonVolume, volumeText(line.carton.volumeM3));
    if (line.carton.weightKg != null) add(I.cartonWeight, weightText(line.carton.weightKg));
  }
  if (line.totalVolumeM3 != null) add(I.lineVolume, volumeText(line.totalVolumeM3));
  if (line.totalWeightKg != null) add(I.lineWeight, weightText(line.totalWeightKg));
  if (line.batchCartons.length > 1)
    add(I.perBatch, <span className="tabular-nums">{batchCartonsText(line.batchCartons)}</span>);
  const { printReadyUrl, technicalSpecUrl } = line.files;
  if (printReadyUrl || technicalSpecUrl)
    add(
      I.files,
      <>
        {printReadyUrl && (
          <a href={printReadyUrl} target="_blank" rel="noreferrer" className={LINK}>
            {I.printReady}
          </a>
        )}
        {technicalSpecUrl && (
          <a href={technicalSpecUrl} target="_blank" rel="noreferrer" className={LINK}>
            {I.technicalSpec}
          </a>
        )}
      </>,
    );
  return facts;
}

/**
 * One line of the request as the Accountant prices it: product, print (from the approved design), cartons, files, and
 * every active warehouse able to print it with its address (HOP-DONG-API §4.1, owner 20/12: facts, none chosen).
 */
export function FactsLine({ line }: { line: CostingFactsLine }) {
  const facts = factsOf(line);
  // The last row of the four-column grid is full, never one cell alone (`rowFillSpans`).
  const spans = rowFillSpans(facts.length);
  return (
    <DetailPanel title={`${line.lineNo}. ${line.sku}`}>
      <FactGrid>
        {facts.map((fact, index) => (
          <Fact key={fact.label} label={fact.label} wide={fact.wide} span={spans[index]}>
            {fact.value}
          </Fact>
        ))}
        <Fact label={I.warehouses(line.warehouses.length)} wide>
          {line.warehouses.length === 0 ? (
            <span className="text-danger">{I.noWarehouse}</span>
          ) : (
            line.warehouses.map((warehouse) => (
              <span key={warehouse.id} className="block">
                {warehouse.name}
                {warehouse.address && <span className={SUB}>{warehouse.address}</span>}
              </span>
            ))
          )}
        </Fact>
      </FactGrid>
    </DetailPanel>
  );
}
