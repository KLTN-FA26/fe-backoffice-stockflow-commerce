import { PricingRequestDetail } from "@/features/pricing-request";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PricingRequestDetail id={id} />;
}
