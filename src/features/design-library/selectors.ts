/** Hàm thuần của kho mẫu. */

import { DESIGN_LIBRARY_LABELS as L, DESIGN_LIBRARY_LIMITS } from "@/constants";
import { fileTooLargeMessage, uploadFileMaxBytes } from "@/constants/upload-limits";

/** Lý do chặn file ngay trên form (chưa gửi đi), `null` = gửi đọc được. */
export function libraryFileProblem(file: File): string | null {
  if (!file.name.toLowerCase().endsWith(".svg")) return L.fileNotSvg;
  if (file.size > uploadFileMaxBytes("designLibrary")) return fileTooLargeMessage("designLibrary");
  return null;
}

/** Tên gợi ý từ tên file: bỏ đuôi, gạch thành khoảng trắng, viết hoa chữ đầu. */
export function suggestedName(fileName: string): string {
  const words = fileName
    .replace(/\.[^.]*$/, "")
    .replace(/[-_\s]+/g, " ")
    .trim();
  return (words.charAt(0).toLocaleUpperCase("vi") + words.slice(1)).slice(
    0,
    DESIGN_LIBRARY_LIMITS.nameMax,
  );
}

/** Sau khi xoá một dòng: trang cuối vừa hết dòng thì lùi một trang (số trang từ 0). */
export const pageAfterDelete = (page: number, rowsOnPage: number): number =>
  rowsOnPage <= 1 && page > 0 ? page - 1 : page;

/** Giá trị nằm trong khoảng; đầu nào để trống (`null`) thì không giới hạn đầu đó. */
export const within = <T extends string | number>(value: T, from: T | null, to: T | null) =>
  (from === null || value >= from) && (to === null || value <= to);
