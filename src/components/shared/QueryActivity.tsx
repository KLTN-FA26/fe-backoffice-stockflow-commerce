"use client";

import { useIsFetching } from "@tanstack/react-query";

import { RefetchBar } from "./RefetchBar";

interface QueryActivityProps {
  label: string;
}

/**
 * Vạch "đang tải lại" của cả trang, cho trang không có một danh sách chính để đặt `RefetchBar`. Nằm trong lề trên của trang
 * và không chiếm chỗ: vạch hiện rồi ẩn không đẩy nội dung lên xuống.
 */
export function QueryActivity({ label }: QueryActivityProps) {
  const fetching = useIsFetching() > 0;
  return (
    <div className="relative mb-0 h-0">
      <RefetchBar active={fetching} label={label} className="absolute inset-x-0 -top-2" />
    </div>
  );
}
