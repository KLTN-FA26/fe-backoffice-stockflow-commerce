import { LocationDetail } from "@/features/warehouse-map/components/locations/detail/LocationDetail";

/** Chi tiết một vị trí của kho (docs 06; docs 20 §4.1) — trang chỉ ghép, layout `[prefix]` lo kho. */
export default async function WarehouseLocationDetailPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  return <LocationDetail code={decodeURIComponent(code)} />;
}
