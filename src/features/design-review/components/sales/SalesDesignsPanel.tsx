"use client";

import { useMemo } from "react";
import { parseAsString, useQueryState } from "nuqs";

import {
  DESIGN_ROUND_STATE_LABELS,
  DESIGN_ROUND_STATES,
  DESIGN_SALES_REVIEW_LABELS as S,
} from "@/constants";

import { textIncludes } from "@/lib/text-match";

import { roundStateOf } from "@/features/design-review/sales-selectors";

import {
  ColumnFilterButton,
  HeaderOptionFilter,
  withHeaderFilters,
} from "@/components/shared/ColumnHeaderFilter";
import { DataTable } from "@/components/shared/DataTable";
import { DetailPanel } from "@/components/shared/DetailPanel";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";

import { REVIEW_LIST_COPY, ROUND_DESIGN_FILTER_COPY as F, ROUND_DETAIL_LABELS as L } from "../copy";
import { salesDesignColumns } from "./sales-design-columns";

import type { ReviewRoundDesign } from "@/features/design-review/types";
import type { SalesColumnArgs } from "./sales-design-columns";

const STATE_OPTIONS = DESIGN_ROUND_STATES.map((value) => ({
  value,
  label: DESIGN_ROUND_STATE_LABELS[value],
}));
const IN_TABLE = "rounded-none border-0 bg-transparent py-10 whitespace-normal";

/**
 * Bảng bản thiết kế của lượt — dữ liệu chính, hiện thẳng (backoffice-erp-ui B12/B16). BE trả cả bộ → lọc theo cột ở FE
 * (khoá URL riêng: tên, vị trí trong lượt). Panel có khung → bảng bỏ khung riêng (B14).
 */
export function SalesDesignsPanel({
  designs,
  progress,
  ...columnArgs
}: {
  designs: readonly ReviewRoundDesign[];
  /** How the designs stand together (`salesProgressText`), beside the table that says it one by one. */
  progress: string;
} & SalesColumnArgs) {
  const [name, setName] = useQueryState("salesDesignName", parseAsString.withDefault(""));
  const [state, setState] = useQueryState("salesDesignState", parseAsString);
  const rows = useMemo(
    () =>
      designs.filter(
        (entry) =>
          textIncludes(entry.design?.name, name) && (!state || roundStateOf(entry) === state),
      ),
    [designs, name, state],
  );
  const filtering = Boolean(name.trim() || state);
  const clear = () => {
    void setName(null);
    void setState(null);
  };

  return (
    <DetailPanel title={L.designs} count={designs.length} description={progress || undefined} flush>
      <DataTable
        className="rounded-none border-0 shadow-none"
        data={rows}
        columns={withHeaderFilters(salesDesignColumns(columnArgs), {
          name: (
            <ColumnFilterButton
              label={F.name.label}
              placeholder={F.name.placeholder}
              value={name}
              onChange={(value) => void setName(value || null)}
            />
          ),
          state: (
            <HeaderOptionFilter
              label={S.colState.toLocaleLowerCase("vi")}
              value={state}
              options={STATE_OPTIONS}
              onChange={(value) => void setState(value)}
              searchPlaceholder={F.outcome.search}
              emptyLabel={F.outcome.empty}
            />
          ),
        })}
        rowKey={(entry) => entry.designId}
        stickyHeader
        pageSize={20}
        emptyState={
          <EmptyState
            className={IN_TABLE}
            title={filtering ? F.noResults : L.emptyDesigns}
            action={
              filtering ? (
                <Button type="button" variant="outline" size="sm" onClick={clear}>
                  {REVIEW_LIST_COPY.clearFilters}
                </Button>
              ) : undefined
            }
          />
        }
      />
    </DetailPanel>
  );
}
