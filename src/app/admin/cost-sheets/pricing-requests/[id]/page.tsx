import { CostingScreen } from "@/features/cost-sheet";

/** Nhập giá vốn of one pricing request (HOP-DONG-API §4; `ADMIN_ROUTES.pricingRequests.costs`). */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CostingScreen pricingRequestId={id} />;
}
