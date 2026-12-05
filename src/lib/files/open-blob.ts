/**
 * Mở một file PDF (Blob) ở tab mới; trình duyệt chặn popup thì tải xuống bằng thẻ `<a download>`.
 * URL tạm được thu hồi sau một phút để tab mới kịp đọc.
 */
export function openBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const opened = window.open(url, "_blank", "noopener,noreferrer");
  if (!opened) {
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.click();
  }
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Mở file BE vừa sinh (`getFile` → `{blob, fileName}`) ở tab mới; xem `openBlob`. Dùng làm `onSuccess` của mutation. */
export function openFile({ blob, fileName }: { blob: Blob; fileName: string }): void {
  openBlob(blob, fileName);
}

/** Mở đường dẫn tải có hạn (BE `DownloadLink {url, expiresAt}`) ở tab mới. */
export function openLink(url: string): void {
  window.open(url, "_blank", "noopener,noreferrer");
}

/** Tab mới mở sẵn lúc bấm, chờ file PDF về (`openPendingTab`). */
export interface PendingTab {
  /** Nạp file vào tab: trang xem PDF bình thường của trình duyệt (không tự gọi lệnh in). */
  show: (blob: Blob, fileName: string) => void;
  /** Tạo file lỗi: đóng tab trống. */
  close: () => void;
}

/**
 * Mở một tab trống NGAY trong thao tác bấm (trình duyệt chỉ cho mở tab mới trong lúc người dùng bấm, không cho sau khi chờ
 * mạng), rồi nạp PDF vào tab đó khi file về. Tab bị chặn thì tải xuống bằng thẻ `<a download>`. URL tạm được thu hồi sau
 * một phút để tab kịp đọc. Không tự mở hộp thoại in (Ctrl P): người dùng xem trước rồi tự in từ trang PDF.
 */
export function openPendingTab(): PendingTab {
  const tab = window.open("", "_blank");
  if (tab) tab.opener = null;
  return {
    show: (blob, fileName) => {
      const url = URL.createObjectURL(blob);
      if (tab && !tab.closed) {
        tab.location.href = url;
      } else {
        const link = document.createElement("a");
        link.href = url;
        link.download = fileName;
        link.click();
      }
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    },
    close: () => {
      if (tab && !tab.closed) tab.close();
    },
  };
}

/** Tải một file (Blob) về máy với đúng tên file, không mở tab. */
export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
