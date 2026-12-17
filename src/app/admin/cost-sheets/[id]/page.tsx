import { CostSheetDetail } from "@/features/cost-sheet";

/** The BE's inbox links here: `/admin/cost-sheets/{id}`. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CostSheetDetail id={id} />;
}
