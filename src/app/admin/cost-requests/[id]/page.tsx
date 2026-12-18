import { QuoteRequestCosting } from "@/features/cost-sheet";

/** Every SKU of one quote request waiting a cost (`GET /cost-requests/by-quote-request/{id}`). */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <QuoteRequestCosting quoteRequestId={id} />;
}
