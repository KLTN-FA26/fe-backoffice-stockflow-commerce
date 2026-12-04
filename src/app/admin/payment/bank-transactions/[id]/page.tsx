import { BankTransactionDetailWithSuggestions } from "@/components/backoffice/BankTransactionDetailWithSuggestions";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <BankTransactionDetailWithSuggestions id={id} />;
}
