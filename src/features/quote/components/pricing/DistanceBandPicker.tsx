"use client";

import { DISTANCE_FEE_LABELS as D } from "@/constants/labels-quote-pricing";
import { formatDecimal } from "@/lib/format/number";
import { FormField } from "@/components/shared/FormField";
import { FORM_SELECT_CLASS } from "@/components/shared/form-control-classes";
import { FormSelect } from "@/components/shared/FormSelect";
import { SelectItem, SelectTrigger, SelectValue } from "@/components/shared/combobox-select";
import { TitledSelectContent } from "@/components/shared/TitledSelectContent";

import type { DistanceBandOption } from "@/features/quote/types";

const ID = "quote-distance-band";
const km = (value: number) => formatDecimal(value, 1);

/**
 * The distance band Sales pick by hand — shown ONLY when the run found no road km (pricing round 2 item 6: a hand band
 * never overrides a real distance, BE 400 `refusal.freightPolicy.bandByHandWithRoad`). The bands come with the run
 * (`distanceShippingFee.bands`); only those `choosableByHand` are offered — the open band charges per extra km and
 * needs the km (BE 400 `refusal.freightPolicy.openBandByHand`). Picking one runs the estimate again with
 * `distanceBandCode`.
 */
export function DistanceBandPicker({
  bands,
  value,
  disabled,
  onChoose,
}: {
  bands: readonly DistanceBandOption[];
  value: string | null;
  disabled: boolean;
  onChoose: (code: string) => void;
}) {
  return (
    <FormField id={ID} label={D.bandPicker} hint={D.bandPickerHint}>
      <FormSelect value={value ?? ""} onValueChange={onChoose} disabled={disabled}>
        <SelectTrigger id={ID} aria-describedby={`${ID}-hint`} className={FORM_SELECT_CLASS}>
          <SelectValue placeholder={D.bandPicker} />
        </SelectTrigger>
        <TitledSelectContent title={D.bandPicker}>
          {bands.map((band) => (
            <SelectItem key={band.code} value={band.code}>
              {D.bandOption(band.code, km(band.fromKm), band.toKm === null ? null : km(band.toKm))}
            </SelectItem>
          ))}
        </TitledSelectContent>
      </FormSelect>
    </FormField>
  );
}
