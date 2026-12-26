"use client";

import { formatDate, formatDateTime } from "@/lib/format/date";

import { DetailPanel, Fact, FactGrid } from "@/components/shared/DetailPanel";
import { EmailText } from "@/components/shared/EmailText";
import { FACT_LABEL_CLASS, FACT_VALUE_CLASS } from "@/components/shared/fact-classes";
import { ActionTrigger } from "@/components/shared/ObjectActions";
import { RowActionsMenu } from "@/components/shared/RowActionsMenu";
import { SlideOverPanel } from "@/components/shared/SlideOverPanel";
import { formatPhone } from "@/lib/format";

import { useLeadHistory } from "../queries";
import { leadHistoryLine, leadInterestsLabel, leadStatusLabel } from "../selectors";

import type { Lead } from "../types";
import type { LeadResubmission } from "../selectors";
import type { LeadRowAction } from "./lead-columns";

/** Thông tin liên hệ của lần khách gửi lại form (ô trống bỏ qua). */
function ResubmittedFields({ form }: { form: LeadResubmission }) {
  const fields = [
    ["Công ty", form.company],
    ["Người liên hệ", form.contact],
    ["Điện thoại", form.phone && formatPhone(form.phone)],
    ["Email", form.email],
  ] as const;
  return (
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-0.5 pt-0.5 text-xs">
      {fields.map(([label, value]) =>
        value ? (
          <div key={label} className="contents">
            <dt className="text-ink-tertiary">{label}</dt>
            <dd className="text-ink-secondary break-words">{value}</dd>
          </div>
        ) : null,
      )}
    </dl>
  );
}

function LeadHistory({ leadId }: { leadId: string }) {
  const history = useLeadHistory(leadId);
  if (history.isPending)
    return <p className="text-ink-tertiary p-4 text-[0.8125rem]">Đang tải lịch sử…</p>;
  if (history.isError || history.data === null)
    return (
      <p className="text-ink-tertiary p-4 text-[0.8125rem]">
        Chưa xem được lịch sử của khách tiềm năng này.
      </p>
    );
  if (history.data.length === 0)
    return <p className="text-ink-tertiary p-4 text-[0.8125rem]">Chưa có lịch sử.</p>;
  return (
    <ol aria-label="Lịch sử khách tiềm năng" className="divide-border-default divide-y">
      {history.data.map((entry, index) => {
        const line = leadHistoryLine(entry);
        return (
          <li key={`${entry.changedAt}-${index}`} className="space-y-0.5 px-4 py-2.5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <span className="text-ink-primary text-[0.8125rem] font-medium">{line.title}</span>
              <time dateTime={entry.changedAt} className="text-ink-tertiary text-xs tabular-nums">
                {formatDateTime(entry.changedAt)}
              </time>
            </div>
            <p className="text-ink-tertiary text-xs">{line.by}</p>
            {line.note && (
              <p className="text-ink-secondary text-xs break-words whitespace-pre-line">
                {line.note}
              </p>
            )}
            {line.resubmission && <ResubmittedFields form={line.resubmission} />}
          </li>
        );
      })}
    </ol>
  );
}

/**
 * What the reader may do with the lead, at the foot of the panel: the next step as the button, the rest behind "⋯". The
 * menu is the row's one and not the header's: that one stays mounted while closed and would take the panel's Esc.
 */
function LeadPanelActions({ name, actions }: { name: string; actions: readonly LeadRowAction[] }) {
  const main = actions.find((action) => !action.danger);
  const rest = actions.filter((action) => action !== main);
  return (
    <div className="flex items-center justify-end gap-2">
      {main && (
        <ActionTrigger
          icon={main.icon}
          label={main.label}
          href={main.href}
          onClick={main.onSelect}
        />
      )}
      <RowActionsMenu label={`Thao tác khác với ${name}`} actions={rest} />
    </div>
  );
}

/**
 * Chi tiết một khách tiềm năng (§10.3, §10.7): thông tin form, ghi chú liên hệ / lý do loại, và lịch sử
 * (`GET /leads/{id}/history`) — giao, liên hệ, loại, chuyển thành khách, và mỗi lần khách gửi lại form (`RESUBMITTED`,
 * kèm thông tin liên hệ của lần gửi đó) để Sale thấy cả hai lần gửi. `actions` là đúng các việc của menu "⋯" trên dòng:
 * đọc xong thì giao / loại ngay tại đây.
 */
export function LeadDetailPanel({
  lead,
  actions,
  onClose,
}: {
  lead: Lead | null;
  actions: readonly LeadRowAction[];
  onClose: () => void;
}) {
  return (
    <SlideOverPanel
      open={lead !== null}
      onClose={onClose}
      title={lead?.companyName ?? ""}
      subtitle={lead?.taxCode ? `MST ${lead.taxCode}` : undefined}
      footer={
        lead && actions.length > 0 ? (
          <LeadPanelActions name={lead.companyName} actions={actions} />
        ) : undefined
      }
    >
      {lead && (
        <div className="space-y-4">
          <DetailPanel title="Thông tin">
            <FactGrid columns={2}>
              <Fact label="Trạng thái">{leadStatusLabel(lead.status)}</Fact>
              <Fact label="Sale được giao">{lead.assignedToName ?? "Chưa giao"}</Fact>
              <Fact label="Người liên hệ">
                {lead.contactName ?? "—"}
                {lead.contactTitle ? ` · ${lead.contactTitle}` : ""}
              </Fact>
              <Fact label="Điện thoại">{lead.phone ? formatPhone(lead.phone) : "—"}</Fact>
              <Fact label="Email">{lead.email ? <EmailText email={lead.email} /> : "—"}</Fact>
              <Fact label="Tỉnh / thành">{lead.province ?? "—"}</Fact>
              <Fact label="Quan tâm">{leadInterestsLabel(lead.interests)}</Fact>
              <Fact label="Sản lượng / tháng">
                {lead.monthlyVolume == null ? "—" : String(lead.monthlyVolume)}
              </Fact>
              <Fact label="Ngày gửi">{lead.createdAt ? formatDate(lead.createdAt) : "—"}</Fact>
            </FactGrid>
            {(
              [
                ["Lời nhắn của khách", lead.note],
                ["Ghi chú liên hệ", lead.contactNote],
                ["Lý do loại", lead.disqualifyReason],
              ] as const
            ).map(([label, value]) =>
              value ? (
                <div key={label} className="mt-4 space-y-1">
                  <p className={FACT_LABEL_CLASS}>{label}</p>
                  <p className={`${FACT_VALUE_CLASS} whitespace-pre-line`}>{value}</p>
                </div>
              ) : null,
            )}
          </DetailPanel>
          <DetailPanel title="Lịch sử" flush>
            <LeadHistory leadId={lead.id} />
          </DetailPanel>
        </div>
      )}
    </SlideOverPanel>
  );
}
