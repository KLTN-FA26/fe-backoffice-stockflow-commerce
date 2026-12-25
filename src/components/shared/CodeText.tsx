import { Fragment } from "react";

/**
 * Mã chứng từ, SKU, mã lô, mã ô: nhóm chữ hoa và số nối bằng gạch, vd "PRD-20261203-9109", "LY-GIAY-DEMO-12OZ". Không bắt
 * giữa một chuỗi khác: biển số "51C-628.14" không phải mã.
 */
const CODE = /(?<![A-Za-z0-9])([A-Z][A-Z0-9]*(?:-[A-Z0-9]+)+)/;

/**
 * Câu có lẫn mã ("Lô PRD-20261203-9109"): chỉ phần mã dùng phông mono, chữ Việt giữ phông nội dung — cùng kiểu với mã
 * đứng một mình ở bảng và khung thông tin.
 */
export function CodeText({ children }: { children: string }) {
  return children.split(CODE).map((part, index) =>
    // `split` với một nhóm bắt: phần tử lẻ là mã, phần tử chẵn là chữ quanh nó
    index % 2 === 1 ? (
      <span key={index} className="font-mono">
        {part}
      </span>
    ) : (
      <Fragment key={index}>{part}</Fragment>
    ),
  );
}
