import { CartonDetailWithAssistant } from "@/components/backoffice/CartonDetailWithAssistant";

/** Chi tiết một thùng trong tab "Kho" (docs 20 §4.1). Trang chỉ ghép; quyền do `CartonDetail` kiểm. */
export default async function WarehouseCartonPage({
  params,
}: {
  params: Promise<{ lpn: string }>;
}) {
  const { lpn } = await params;
  return <CartonDetailWithAssistant lpn={lpn} />;
}
