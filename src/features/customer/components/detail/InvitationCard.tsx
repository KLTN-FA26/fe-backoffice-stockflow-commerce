"use client";

import { LoaderCircle, Send } from "lucide-react";

import { CUSTOMER_DETAIL_LABELS } from "@/constants/labels-customer-detail";
import { formatDateTime } from "@/lib/format/date";
import { useResendInvitation } from "@/features/customer/mutations";
import { usePortalInvitation } from "@/features/customer/queries";
import { Fact, FactGrid } from "@/components/shared/DetailPanel";
import { Notice } from "@/components/shared/Notice";
import { QueryPanel } from "@/components/shared/QueryPanel";
import { Button } from "@/components/ui/button";

const L = CUSTOMER_DETAIL_LABELS.portal;
const STATE_LABEL = {
  PENDING: "Đang chờ khách kích hoạt",
  EXPIRED: "Lời mời đã hết hạn",
  ACTIVATED: "Đã kích hoạt",
  NO_ACCOUNT: "Không có tài khoản portal",
  UNAVAILABLE: "Lời mời hiện không khả dụng",
} as const;

const DELIVERY_LABEL = { SENT: "Đã gửi email", FAILED: "Gửi email thất bại" } as const;

/**
 * Lời mời portal — trạng thái thật từ BE; nút gửi lại chỉ khi khách còn chờ kích hoạt. Trang chỉ dựng khối này cho người
 * được xem (`canViewInvitation`).
 */
export function InvitationCard({
  customerId,
  canResend,
}: {
  customerId: string;
  canResend: boolean;
}) {
  const invitation = usePortalInvitation(customerId);
  const resend = useResendInvitation();
  const data = invitation.data;
  return (
    <QueryPanel
      title={L.title}
      flush={false}
      query={invitation}
      failed={L.loadError}
      empty={false}
      actions={
        canResend && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={resend.isPending}
            onClick={() => resend.mutate(customerId)}
          >
            {resend.isPending ? (
              <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="size-3.5" aria-hidden="true" />
            )}
            {L.resend}
          </Button>
        )
      }
    >
      {data && (
        <div className="space-y-3">
          <FactGrid columns={4}>
            <Fact label={L.status}>{STATE_LABEL[data.state]}</Fact>
            {data.delivery && <Fact label={L.email}>{DELIVERY_LABEL[data.delivery]}</Fact>}
            {data.issuedAt && <Fact label={L.issuedAt}>{formatDateTime(data.issuedAt)}</Fact>}
            {data.expiresAt && <Fact label={L.expiresAt}>{formatDateTime(data.expiresAt)}</Fact>}
          </FactGrid>
          {data.delivery === "FAILED" && <Notice tone="warning">{L.failedDelivery}</Notice>}
        </div>
      )}
    </QueryPanel>
  );
}
