import { PickingRoutePage } from "../_components/PickingRoutePage";

export default async function PickingDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PickingRoutePage id={id} />;
}
