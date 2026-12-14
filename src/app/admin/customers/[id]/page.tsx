import { CustomerDetailWithCredits } from "@/components/backoffice/CustomerDetailWithCredits";
import { RelatedConversationLink } from "@/components/backoffice/RelatedConversationLink";

export default async function CustomerDetailPage({ params }: PageProps<"/admin/customers/[id]">) {
  const { id } = await params;
  return (
    <>
      <RelatedConversationLink target={{ kind: "CUSTOMER", id }} />
      <CustomerDetailWithCredits id={id} />
    </>
  );
}
