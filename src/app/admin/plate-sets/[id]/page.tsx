import { PlateSetDetail } from "@/features/plate-set";

export default async function PlateSetDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PlateSetDetail id={id} />;
}
