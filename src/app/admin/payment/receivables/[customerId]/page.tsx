import { CustomerDebtView } from "@/features/reporting";

/** Công nợ một khách (duyệt 05/12) — quyền `reporting-receivables:VIEW_PAGE` do `CustomerDebtView` kiểm. */
export default async function Page({ params }: { params: Promise<{ customerId: string }> }) {
  const { customerId } = await params;
  return <CustomerDebtView customerId={customerId} />;
}
