import { VariantList } from "@/features/product";

/**
 * Quy cách (biến thể) của mọi sản phẩm — plan 2026-12-02 §5.2.1 (A3). Route này trước chỉ chuyển sang từ điển
 * thuộc tính (màn "Thuộc tính biến thể" cũ); từ điển ở `/admin/attributes`.
 */
export default function VariantsPage() {
  return <VariantList />;
}
