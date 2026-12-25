import { CustomerDebtPage } from "@/components/backoffice/CustomerDebtPage";
import { RelatedConversationLink } from "@/components/backoffice/RelatedConversationLink";

/** Công nợ một khách (duyệt 05/12) — quyền `reporting-receivables:VIEW_PAGE` do `CustomerDebtView` kiểm. */
export default async function Page({ params }: { params: Promise<{ customerId: string }> }) {
  const { customerId } = await params;
  return (
    <>
      <RelatedConversationLink target={{ kind: "CUSTOMER", id: customerId }} />
      <CustomerDebtPage customerId={customerId} />
    </>
  );
}
