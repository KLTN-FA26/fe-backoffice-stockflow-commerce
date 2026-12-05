"use client";

import { useEffect, useState } from "react";

/** Link `blob:` xem trước của một file ở máy; thu hồi khi đổi file hoặc khi component biến mất. `null` → không có link. */
export function useObjectUrl(file: File | null): string | null {
  const [made, setMade] = useState<{ file: File; url: string } | null>(null);
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    // Link blob là tài nguyên ngoài React: tạo ở effect (an toàn với StrictMode chạy effect hai lần), thu hồi ở cleanup
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMade({ file, url });
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return file && made?.file === file ? made.url : null;
}
