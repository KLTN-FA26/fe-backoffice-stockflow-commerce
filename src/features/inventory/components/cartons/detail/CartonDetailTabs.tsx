"use client";

import { parseAsStringLiteral, useQueryState } from "nuqs";

import { CARTON_LIST_LABELS as L } from "@/constants";

import { PageTabPanel, PageTabs } from "@/components/shared/PageTabs";

import { CartonHolds } from "./CartonContents";
import { CartonHistory } from "./CartonHistory";

import type { CartonDetail } from "@/features/inventory/quarantine-types";

const D = L.detail;
const TABS = ["history", "holds"] as const;
type TabKey = (typeof TABS)[number];
const ID = "carton-detail";

/**
 * Nhóm ít dùng của thùng (backoffice-erp-ui B12): lịch sử di chuyển và đơn đang giữ, tab đang chọn trên URL `?tab=`.
 * "Đơn đang giữ" chỉ có khi có đơn giữ thùng.
 */
export function CartonDetailTabs({ carton }: { carton: CartonDetail }) {
  const holds = carton.heldFor.length;
  const tabs = TABS.filter((key) => key !== "holds" || holds > 0);
  const [tab, setTab] = useQueryState("tab", parseAsStringLiteral(TABS).withDefault("history"));
  const current: TabKey = tabs.includes(tab) ? tab : "history";
  return (
    <section className="mt-6">
      <PageTabs
        tabs={tabs.map((value) =>
          value === "holds"
            ? { value, label: D.holdsTab, count: holds }
            : { value, label: D.history },
        )}
        value={current}
        onChange={(next) => void setTab(next === "history" ? null : next)}
        idPrefix={ID}
        ariaLabel={D.tabs}
      />
      <PageTabPanel idPrefix={ID} value={current}>
        {current === "history" ? (
          <CartonHistory lpn={carton.lpn} />
        ) : (
          <CartonHolds holds={carton.heldFor} />
        )}
      </PageTabPanel>
    </section>
  );
}
