import { CostSheetDetailWithHistory } from "@/components/backoffice/CostSheetDetailWithHistory";

/** The BE's inbox links here: `/admin/cost-sheets/{id}`. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CostSheetDetailWithHistory id={id} />;
}
