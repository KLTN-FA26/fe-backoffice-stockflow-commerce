import { OrderPaymentEntry } from "@/components/backoffice/OrderPaymentEntry";

export default async function Page({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  return <OrderPaymentEntry orderId={orderId} />;
}
