"use client";

import { FileClock } from "lucide-react";

import { EINVOICE_LATE_WARNING, EINVOICE_STATUSES, EINVOICE_TYPES } from "@/constants/einvoice";
import { EINVOICE_LABELS, EINVOICE_TYPE_LABELS } from "@/constants/labels-einvoice";
import { EINVOICE_SCOPE_PERMISSIONS } from "@/constants/permissions";
import { useCan } from "@/lib/auth/components/Can";
import { formatDateTime } from "@/lib/format/date";
import { CustomerName } from "@/components/backoffice/CustomerName";
import { FilterChip, FilterSelect } from "@/components/backoffice/FilterSelect";
import { DatePicker } from "@/components/shared/DatePicker";
import { TOOLBAR_ACTION_CLASS } from "@/components/shared/ListToolbar";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

import { einvoiceStatusLabel, orderNumberOnRows } from "../selectors";

import type { ReactNode } from "react";
import type { EInvoiceListState } from "./useEInvoiceListState";

const L = EINVOICE_LABELS.list;
const C = EINVOICE_LABELS.columns;
const STATUS_OPTIONS = EINVOICE_STATUSES.map((value) => ({
  value,
  label: einvoiceStatusLabel(value),
}));
const TYPE_OPTIONS = EINVOICE_TYPES.map((value) => ({ value, label: EINVOICE_TYPE_LABELS[value] }));
/** Mốc trên URL sai định dạng → hiện nguyên chữ (`formatDateTime` ném lỗi với ngày không hợp lệ). */
function stampOf(iso: string): string {
  try {
    return formatDateTime(iso);
  } catch {
    return iso;
  }
}
const LABEL = "text-ink-secondary text-[0.8125rem]";

/**
 * Bộ lọc hoá đơn (BE `GET /einvoices`). "Chờ phát hành" = nháp (docs 21 §4.1 bước 3); "Quá hạn phát
 * hành" gửi `dueBefore` = bây giờ. Đơn / khách / cảnh báo (trừ "lập trễ") chỉ lọc qua liên kết, hiện thành chip.
 * "Khách tôi phụ trách" (`responsibleToMe`, §E8): người đọc mọi khách (`einvoices-all-customers:READ`) không có khách
 * phụ trách nên không thấy ô này, trừ khi liên kết đã bật nó (để tắt được). UI-only — BE lọc theo phạm vi của người gọi.
 */
export function EInvoiceFilters({ s, actions }: { s: EInvoiceListState; actions?: ReactNode }) {
  const readsEveryCustomer = useCan(EINVOICE_SCOPE_PERMISSIONS.allCustomers);
  const showResponsible = !readsEveryCustomer || s.responsibleToMe === true;
  return (
    <div className="mb-3 flex flex-wrap items-center gap-3">
      {showResponsible && (
        <div className="flex items-center gap-2">
          <Checkbox
            id="einvoice-responsible"
            checked={s.responsibleToMe === true}
            disabled={s.responsibleToMe === undefined}
            onCheckedChange={(checked) => s.setResponsibleToMe(checked === true)}
          />
          <Label htmlFor="einvoice-responsible" className={LABEL}>
            {L.responsibleToMe}
          </Label>
        </div>
      )}
      <Button
        type="button"
        size="sm"
        variant={s.pendingOn ? "default" : "outline"}
        aria-pressed={s.pendingOn}
        className={TOOLBAR_ACTION_CLASS}
        onClick={() => s.setStatus(s.pendingOn ? null : "DRAFT")}
      >
        <FileClock className="size-3.5" /> {L.pendingPreset}
      </Button>
      <FilterSelect
        id="einvoice-status"
        label={C.status}
        allLabel={L.statusAll}
        value={s.status}
        options={STATUS_OPTIONS}
        onChange={(value) => s.setStatus(value)}
      />
      <FilterSelect
        id="einvoice-type"
        label={C.type}
        allLabel={L.typeAll}
        value={s.type}
        options={TYPE_OPTIONS}
        onChange={(value) => s.setType(value)}
      />
      <div className="flex items-center gap-2">
        <Checkbox
          id="einvoice-overdue"
          checked={s.overdue === true}
          onCheckedChange={(checked) => s.setOverdue(checked === true ? true : null)}
        />
        <Label htmlFor="einvoice-overdue" className={LABEL}>
          {L.overdueOnly}
        </Label>
      </div>
      <div className="flex items-center gap-2">
        <Checkbox
          id="einvoice-late"
          checked={s.late === true}
          onCheckedChange={(checked) => s.setLate(checked === true ? true : null)}
        />
        <Label htmlFor="einvoice-late" className={LABEL}>
          {L.lateOnly}
        </Label>
      </div>
      <div className="flex items-center gap-2">
        <Label htmlFor="einvoice-from" className={LABEL}>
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
        <Label htmlFor="einvoice-to" className={LABEL}>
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
      {s.orderId && (
        <FilterChip label={L.orderChip} onClear={() => s.setOrderId("")}>
          <span className="font-mono">
            {orderNumberOnRows(s.query.data?.items, s.orderId) ?? L.orderChipUnknown}
          </span>
        </FilterChip>
      )}
      {s.warning && s.warning !== EINVOICE_LATE_WARNING && (
        <FilterChip label={L.warningChip} onClear={() => s.setWarning(null)}>
          {L.warningShort[s.warning] ?? s.warning}
        </FilterChip>
      )}
      {s.submittedBefore && (
        <FilterChip label={L.submittedBeforeChip} onClear={() => s.setSubmittedBefore("")}>
          {stampOf(s.submittedBefore)}
        </FilterChip>
      )}
      {s.customerId && (
        <FilterChip label={L.customerChip} onClear={() => s.setCustomerId("")}>
          <CustomerName id={s.customerId} link={false} />
        </FilterChip>
      )}
      {s.hasFilters && (
        <Button type="button" variant="ghost" size="xs" onClick={s.clearFilters}>
          {L.clearFilters}
        </Button>
      )}
      {actions ? <div className="ml-auto">{actions}</div> : null}
    </div>
  );
}
