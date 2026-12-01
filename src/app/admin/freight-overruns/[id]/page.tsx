import { FreightOverrunDetail } from "@/features/freight-overrun";

/** Chi tiết yêu cầu duyệt giá xe vượt ngân sách (VC-12) — link thông báo hộp thư trỏ route này. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <FreightOverrunDetail id={id} />;
}
