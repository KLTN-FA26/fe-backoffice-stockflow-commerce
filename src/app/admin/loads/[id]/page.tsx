import { LoadScreenWithLayout } from "@/components/backoffice/LoadScreenWithLayout";

export default async function LoadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <LoadScreenWithLayout id={id} />;
}
