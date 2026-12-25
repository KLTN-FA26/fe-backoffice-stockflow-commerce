"use client";

import { EINVOICE_LATE_WARNING, EINVOICE_STATUSES, EINVOICE_TYPES } from "@/constants/einvoice";
import { EINVOICE_LABELS, EINVOICE_TYPE_LABELS } from "@/constants/labels-einvoice";
import { EINVOICE_SCOPE_PERMISSIONS } from "@/constants/permissions";
import { columnSummaryItem, columnToolbarProps } from "@/hooks/use-column-visibility";
import { useCan } from "@/lib/auth/components/Can";
import { formatDate, formatDateTime } from "@/lib/format/date";
import { CustomerName } from "@/components/backoffice/CustomerName";
import { DatePicker } from "@/components/shared/DatePicker";
import {
  ListFilterColumn,
  ListFilterSection,
  ListToolbar,
  ToolbarSwitch,
} from "@/components/shared/ListToolbar";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

import { einvoiceStatusLabel, orderNumberOnRows } from "../selectors";

import { EINVOICE_COLUMN_KEYS, EINVOICE_COLUMN_LABELS } from "./einvoice-columns";

import type { ListSummaryItem } from "@/components/shared/ListToolbar";
import type { ColumnVisibility } from "@/hooks/use-column-visibility";
import type { EInvoiceColumn } from "./einvoice-columns";
import type { EInvoiceListState } from "./useEInvoiceListState";

const L = EINVOICE_LABELS.list;
const C = EINVOICE_LABELS.columns;
const STATUS_OPTIONS = EINVOICE_STATUSES.map((value) => ({
  value,
  label: einvoiceStatusLabel(value),
}));
const TYPE_OPTIONS = EINVOICE_TYPES.map((value) => ({ value, label: EINVOICE_TYPE_LABELS[value] }));
/** Mốc trên URL sai định dạng → hiện nguyên chữ (hàm định dạng ném lỗi với ngày không hợp lệ). */
function textOf(iso: string, format: (iso: string) => string): string {
  try {
    return format(iso);
  } catch {
    return iso;
  }
}
const dayOf = (iso: string) => (iso ? textOf(iso, formatDate) : "…");

/** Chip của từng bộ lọc đang bật; đơn / khách / cảnh báo (trừ "lập trễ") chỉ lọc qua liên kết nên chỉ có chip. */
function summaryOf(s: EInvoiceListState): ListSummaryItem[] {
  return [
    {
      label: C.status,
      value: s.status ? einvoiceStatusLabel(s.status) : L.statusAll,
      active: !!s.status,
      onClear: () => s.setStatus(null),
    },
    {
      label: C.type,
      value: s.type ? EINVOICE_TYPE_LABELS[s.type] : L.typeAll,
      active: !!s.type,
      onClear: () => s.setType(null),
    },
    {
      label: L.overdueOnly,
      value: L.yes,
      active: s.overdue === true,
      onClear: () => s.setOverdue(null),
    },
    { label: L.lateOnly, value: L.yes, active: s.late === true, onClear: () => s.setLate(null) },
    {
      label: L.issued,
      value: `${dayOf(s.issuedFrom)} – ${dayOf(s.issuedTo)}`,
      active: !!s.issuedFrom || !!s.issuedTo,
      onClear: () => {
        s.setIssuedFrom("");
        s.setIssuedTo("");
      },
    },
    {
      label: L.orderChip,
      value: s.orderId ? (
        <span className="font-mono">
          {orderNumberOnRows(s.query.data?.items, s.orderId) ?? L.orderChipUnknown}
        </span>
      ) : (
        ""
      ),
      active: !!s.orderId,
      onClear: () => s.setOrderId(""),
    },
    {
      label: L.warningChip,
      value: s.warning ? (L.warningShort[s.warning] ?? s.warning) : "",
      active: !!s.warning && s.warning !== EINVOICE_LATE_WARNING,
      onClear: () => s.setWarning(null),
    },
    {
      label: L.submittedBeforeChip,
      value: s.submittedBefore ? textOf(s.submittedBefore, formatDateTime) : "",
      active: !!s.submittedBefore,
      onClear: () => s.setSubmittedBefore(""),
    },
    {
      label: L.customerChip,
      value: s.customerId ? <CustomerName id={s.customerId} link={false} /> : "",
      active: !!s.customerId,
      onClear: () => s.setCustomerId(""),
    },
  ];
}

function PanelCheckbox({
  id,
  label,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <Checkbox id={id} checked={checked} onCheckedChange={(next) => onChange(next === true)} />
      <Label htmlFor={id} className="text-sm font-normal">
        {label}
      </Label>
    </div>
  );
}

/**
 * Thanh lọc hoá đơn (BE `GET /einvoices`, không có tham số tìm chữ nên không có ô tìm). "Chờ phát hành" = nháp (docs 21
 * §4.1 bước 3); "Quá hạn phát hành" gửi `dueBefore` = bây giờ. "Khách của tôi" (`responsibleToMe`, §E8): người đọc mọi
 * khách (`einvoices-all-customers:READ`) không có khách phụ trách nên không thấy công tắc này, trừ khi liên kết đã bật nó
 * (để tắt được). UI-only — BE lọc theo phạm vi của người gọi.
 */
export function EInvoiceFilters({
  s,
  columns,
}: {
  s: EInvoiceListState;
  columns: ColumnVisibility<EInvoiceColumn>;
}) {
  const readsEveryCustomer = useCan(EINVOICE_SCOPE_PERMISSIONS.allCustomers);
  const showResponsible = !readsEveryCustomer || s.responsibleToMe === true;
  return (
    <ListToolbar
      {...columnToolbarProps(columns, EINVOICE_COLUMN_LABELS, EINVOICE_COLUMN_KEYS)}
      statusOptions={STATUS_OPTIONS}
      selectedStatuses={s.status ? [s.status] : []}
      onToggleStatus={(value) => s.setStatus(s.status === value ? null : value)}
      onClearStatuses={() => s.setStatus(null)}
      hasStatusFilter={!!s.status}
      tools={
        <>
          {showResponsible && s.responsibleToMe !== undefined && (
            <ToolbarSwitch
              label={L.responsibleToMe}
              checked={s.responsibleToMe}
              onCheckedChange={s.setResponsibleToMe}
            />
          )}
          <ToolbarSwitch
            label={L.pendingPreset}
            checked={s.pendingOn}
            onCheckedChange={(checked) => s.setStatus(checked ? "DRAFT" : null)}
          />
        </>
      }
      filterPanel={
        <>
          <ListFilterColumn
            title={C.type}
            searchPlaceholder={L.typeSearch}
            emptyText={L.noOption}
            options={TYPE_OPTIONS}
            isChecked={(value) => value === s.type}
            onSelect={(value) => s.setType(s.type === value ? null : value)}
          />
          <ListFilterSection title={L.issued}>
            <div className="space-y-1.5">
              <Label htmlFor="einvoice-from" className="text-sm font-normal">
                {L.issuedFrom}
              </Label>
              <DatePicker
                quickKind="past"
                id="einvoice-from"
                value={s.issuedFrom}
                onChange={s.setIssuedFrom}
                clearable
                className="h-8 w-[10.5rem]"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="einvoice-to" className="text-sm font-normal">
                {L.issuedTo}
              </Label>
              <DatePicker
                quickKind="past"
                id="einvoice-to"
                value={s.issuedTo}
                onChange={s.setIssuedTo}
                clearable
                className="h-8 w-[10.5rem]"
              />
            </div>
          </ListFilterSection>
          <ListFilterSection title={L.warnings}>
            <PanelCheckbox
              id="einvoice-overdue"
              label={L.overdueOnly}
              checked={s.overdue === true}
              onChange={(checked) => s.setOverdue(checked ? true : null)}
            />
            <PanelCheckbox
              id="einvoice-late"
              label={L.lateOnly}
              checked={s.late === true}
              onChange={(checked) => s.setLate(checked ? true : null)}
            />
          </ListFilterSection>
        </>
      }
      hasPanelFilter={
        !!s.type || !!s.issuedFrom || !!s.issuedTo || s.overdue === true || s.late === true
      }
      onClearPanelFilters={() => {
        s.setType(null);
        s.setIssuedFrom("");
        s.setIssuedTo("");
        s.setOverdue(null);
        s.setLate(null);
      }}
      summaryItems={[...summaryOf(s), columnSummaryItem(columns)]}
      onResetAll={() => {
        s.clearFilters();
        columns.reset();
      }}
      resetDisabled={!s.hasFilters && !columns.hasColumnConfig}
    />
  );
}
