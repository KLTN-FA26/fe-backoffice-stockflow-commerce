"use client";

import { COSTING_LABELS } from "@/constants/labels-cost-pricing";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";
import { FactGroup, Fact } from "@/components/shared/DetailPanel";
import { StatusTag } from "@/components/shared/StatusTag";

import { MONO } from "../shared";
import {
  batchCartonsText,
  cartonSizeText,
  DASH,
  inksText,
  volumeText,
  weightText,
} from "./facts-format";

import type { CostingFactsLine } from "../../types";

const I = COSTING_LABELS.line;
const LINK = "text-accent-text block font-medium hover:underline";

function PlateFee({ plateSet }: { plateSet: NonNullable<CostingFactsLine["plateSet"]> }) {
  return (
    <>
      {plateSet.plateCost == null ? DASH : formatMoney(plateSet.plateCost, "VND")}
      <span className="text-ink-tertiary block text-xs font-normal">
        {I.plateReuse[plateSet.plateReuse] ?? plateSet.plateReuse}
        {plateSet.holder ? ` · ${plateSet.holder.name}` : ""}
      </span>
      {plateSet.expired && <StatusTag tone="danger">{I.plateExpired}</StatusTag>}
    </>
  );
}

/** One line of the request as the Accountant prices it: product, print (from the approved design), cartons, files. */
export function FactsLine({ line }: { line: CostingFactsLine }) {
  const product = [line.productName, line.variantName].filter(Boolean).join(" · ") || DASH;
  return (
    <FactGroup title={`${line.lineNo}. ${line.sku}`}>
      <Fact label={I.product} wide>
        <span>{product}</span>
        {line.material && <span className="text-ink-secondary block text-xs">{line.material}</span>}
      </Fact>
      <Fact label={I.method}>{line.printMethodName}</Fact>
      <Fact label={I.layout}>{line.layout ?? DASH}</Fact>
      <Fact label={I.colours}>
        {line.colourCount == null ? DASH : formatNumber(line.colourCount)}
      </Fact>
      <Fact label={I.plates}>{line.plateCount == null ? DASH : formatNumber(line.plateCount)}</Fact>
      <Fact label={I.inks} wide>
        {inksText(line.inks)}
      </Fact>
      <Fact label={I.plateFee}>{line.plateSet ? <PlateFee plateSet={line.plateSet} /> : DASH}</Fact>
      <Fact label={I.producer}>
        {line.producer.name}
        <span className="text-ink-tertiary block text-xs font-normal">
          {line.producer.address ?? DASH}
        </span>
      </Fact>
      <Fact label={I.perCarton}>{formatNumber(line.unitsPerCarton)}</Fact>
      <Fact label={I.cartons}>{formatNumber(line.cartons)}</Fact>
      <Fact label={I.units}>{formatNumber(line.totalUnits)}</Fact>
      <Fact label={I.carton}>
        <span className={MONO}>{line.carton ? cartonSizeText(line.carton) : DASH}</span>
      </Fact>
      <Fact label={I.cartonVolume}>{volumeText(line.carton?.volumeM3)}</Fact>
      <Fact label={I.cartonWeight}>{weightText(line.carton?.weightKg)}</Fact>
      <Fact label={I.lineVolume}>{volumeText(line.totalVolumeM3)}</Fact>
      <Fact label={I.lineWeight}>{weightText(line.totalWeightKg)}</Fact>
      <Fact label={I.perBatch} wide>
        <span className="tabular-nums">{batchCartonsText(line.batchCartons)}</span>
      </Fact>
      <Fact label={I.files}>
        {line.files.printReadyUrl && (
          <a href={line.files.printReadyUrl} target="_blank" rel="noreferrer" className={LINK}>
            {I.printReady}
          </a>
        )}
        {line.files.technicalSpecUrl && (
          <a href={line.files.technicalSpecUrl} target="_blank" rel="noreferrer" className={LINK}>
            {I.technicalSpec}
          </a>
        )}
        {!line.files.printReadyUrl && !line.files.technicalSpecUrl && DASH}
      </Fact>
    </FactGroup>
  );
}
