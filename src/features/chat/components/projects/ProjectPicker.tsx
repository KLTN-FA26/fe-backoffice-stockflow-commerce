"use client";

import { CHAT_PROJECT_LABELS as L } from "@/constants/chat-projects";

import { useCustomerDesignProjects } from "@/lib/references/customer-projects";

import { FormField } from "@/components/shared/FormField";
import { OptionCombobox } from "@/components/shared/OptionCombobox";

export function ProjectPicker({
  customerId,
  value,
  onChange,
  excludeId,
}: {
  customerId: string;
  value: string;
  onChange: (value: string) => void;
  excludeId?: string;
}) {
  const query = useCustomerDesignProjects(customerId);
  const options = (query.data ?? [])
    .filter((p) => p.id !== excludeId)
    .map((p) => ({ value: p.id, label: p.name }));
  return (
    <FormField id="chat-project-picker" label={L.project}>
      <OptionCombobox
        id="chat-project-picker"
        text={{
          ariaLabel: L.project,
          placeholder: L.pick,
          search: L.pick,
          loading: L.loading,
          empty: L.noProjects,
          failed: L.failed,
          retry: L.retry,
        }}
        displayValue={options.find((p) => p.value === value)?.label ?? ""}
        onSelect={onChange}
        options={options}
        loading={query.isLoading}
        failed={query.isError}
        onRetry={() => void query.refetch()}
      />
    </FormField>
  );
}
