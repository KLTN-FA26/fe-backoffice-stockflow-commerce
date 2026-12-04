"use client";

import { PRICING_LABELS as L } from "@/constants/labels-pricing-settings";
import { SETTINGS_TABLE } from "@/constants/settings-table";

import { ListToolbar } from "./ListToolbar";

interface SettingsTableToolsProps {
  caption: string;
  options: { value: string; label: string }[];
  selected: string[];
  search?: string;
  sort: string;
  onSearch?: (value: string) => void;
  onColumns: (keys: string[]) => void;
  onSortClear: () => void;
  reset: () => void;
}

export function SettingsTableTools({
  caption,
  options,
  selected,
  search,
  sort,
  onSearch,
  onColumns,
  onSortClear,
  reset,
}: SettingsTableToolsProps) {
  const defaults = options.map((o) => o.value);
  const changed = selected.length !== defaults.length;
  return (
    <ListToolbar
      controlsIn="summary"
      search={search}
      onSearchChange={onSearch}
      searchPlaceholder={caption}
      columnOptions={options.length >= SETTINGS_TABLE.columnControlsMin ? options : undefined}
      selectedColumns={selected}
      defaultColumns={defaults}
      lockedColumns={defaults.slice(0, 1)}
      visibleColumnCount={selected.length}
      onToggleColumn={(key) => {
        const next = selected.includes(key)
          ? selected.filter((k) => k !== key)
          : [...selected, key];
        if (next.length) onColumns(next);
      }}
      onResetColumns={() => onColumns([])}
      hasColumnConfig={changed}
      summaryItems={[
        { label: L.search, value: search, active: !!search, onClear: () => onSearch?.("") },
        {
          label: L.visibleColumns,
          value: `${selected.length}/${defaults.length}`,
          active: changed,
          onClear: () => onColumns([]),
        },
        {
          label: L.sort,
          value: options.find((o) => o.value === sort.replace(/^-/, ""))?.label,
          active: !!sort,
          onClear: onSortClear,
        },
      ]}
      onResetAll={reset}
      resetDisabled={!search && !sort && !changed}
    />
  );
}
