import { QuoteDetailWithAssistant } from "@/components/backoffice/QuoteDetailWithAssistant";

export default async function QuoteDetailPage({ params }: PageProps<"/admin/quotes/[id]">) {
  const { id } = await params;
  return (
    <>
      <QuoteDetailWithAssistant id={id} />
    </>
  );
}
