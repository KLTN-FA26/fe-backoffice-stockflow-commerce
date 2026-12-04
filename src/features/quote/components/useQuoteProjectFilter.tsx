"use client";

import { parseAsBoolean, parseAsString, useQueryState } from "nuqs";

import {
  QUOTE_PROJECT_LABELS as L,
  QUOTE_PROJECT_PARAMS as P,
} from "@/constants/labels-quote-project";

import { useCustomerProjects } from "@/features/quote/project-options";

import { ListFilterColumn } from "@/components/shared/ListToolbar";

const LEGACY = "__legacy__";

/** Backend provides explicit metadata. */
export function useQuoteProjectFilter(customerId: string, onChange: () => void) {
  const [projectId, setProjectId] = useQueryState(P.projectId, parseAsString.withDefault(""));
  const [legacy, setLegacy] = useQueryState(P.legacy, parseAsBoolean);
  const projects = useCustomerProjects(customerId);
  const active = !!projectId || legacy === true;
  const set = (next: { projectId: string | null; legacy: boolean | null }) => {
    void setProjectId(next.projectId);
    void setLegacy(next.legacy);
    onChange();
  };
  const options = [
    { value: LEGACY, label: L.filterLegacy },
    ...(projects.data ?? []).map((project) => ({
      value: project.id,
      label: project.name || L.unknownProject,
    })),
  ];
  const chosenName =
    legacy === true
      ? L.filterLegacy
      : (projects.data?.find((project) => project.id === projectId)?.name ?? L.unknownProject);
  const column = (
    <ListFilterColumn
      title={L.filterTitle}
      searchPlaceholder={L.filterSearch}
      emptyText={customerId ? L.none : L.filterNeedCustomer}
      options={options}
      isChecked={(value) => (value === LEGACY ? legacy === true : value === projectId)}
      onSelect={(value) => {
        const checked = value === LEGACY ? legacy === true : value === projectId;
        if (checked) set({ projectId: null, legacy: null });
        else if (value === LEGACY) set({ projectId: null, legacy: true });
        else set({ projectId: value, legacy: null });
      }}
    />
  );
  const clear = () => set({ projectId: null, legacy: null });
  return {
    active,
    column,
    /** Tham số BE, gửi cùng danh sách và số đếm. */
    scope: { projectId: projectId || undefined, legacy: legacy === true || undefined },
    summaryItem: {
      label: L.filterTitle,
      value: active ? chosenName : L.filterAll,
      active,
      onClear: clear,
    },
    clear,
    /** Đổi khách: dự án của khách cũ không còn nghĩa. */
    clearProject: () => void setProjectId(null),
  };
}
