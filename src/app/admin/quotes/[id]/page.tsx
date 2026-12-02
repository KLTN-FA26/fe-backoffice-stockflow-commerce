import { QuoteDetailWithAssistant } from "@/components/backoffice/QuoteDetailWithAssistant";
import { RelatedConversationLink } from "@/components/backoffice/RelatedConversationLink";

export default async function QuoteDetailPage({ params }: PageProps<"/admin/quotes/[id]">) {
  const { id } = await params;
  return (
    <>
      <RelatedConversationLink target={{ kind: "QUOTE", id }} />
      <QuoteDetailWithAssistant id={id} />
    </>
  );
}
