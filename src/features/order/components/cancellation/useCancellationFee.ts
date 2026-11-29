"use client";

import { useState } from "react";

import { parseFeeAmount } from "../useAgreedFeeFields";

import type { FeeBearer } from "@/constants/payment";
import type { FeeBearerChoice } from "./FeeBearerField";

export type CancellationFeeMode = "none" | "percent" | "agreed";

/**
 * Trạng thái ô "phí giữ lại" của hộp thoại duyệt yêu cầu huỷ (docs 17 §4.8 bước 30): không phí / % số tiền đã thu / số
 * tiền thoả thuận — chọn một. `values` gộp vào input trước khi validate: chế độ nào không chọn thì không gửi field đó.
 * Ô % rỗng ở chế độ "percent" thành NaN để schema báo "Nhập tỷ lệ…" thay vì lặng lẽ coi là 0.
 *
 * Bên chịu phí (HOP-DONG-API-2 §C7): không chọn sẵn; chỉ gửi khi có phí. Công ty chịu một số tiền thoả thuận, không
 * theo % — chọn "Công ty" khi đang ở chế độ % thì chuyển sang số tiền thoả thuận (ô % bị khoá).
 */
export function useCancellationFee() {
  const [mode, setMode] = useState<CancellationFeeMode>("none");
  const [percent, setPercent] = useState("");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [detail, setDetail] = useState("");
  const [bearer, setBearerState] = useState<FeeBearerChoice>("");
  const setBearer = (next: FeeBearer) => {
    setBearerState(next);
    if (next === "COMPANY" && mode === "percent") setMode("agreed");
  };
  return {
    mode,
    percent,
    amount,
    reason,
    detail,
    bearer,
    setBearer,
    setMode,
    setPercent,
    setAmount,
    setReason,
    setDetail,
    values: {
      retainedPercent:
        mode === "percent" ? (percent.trim() === "" ? Number.NaN : Number(percent)) : undefined,
      agreedFee: mode === "agreed" ? { amount: parseFeeAmount(amount), reason, detail } : undefined,
      feeBearer: mode !== "none" && bearer ? bearer : undefined,
    },
  };
}

export type CancellationFeeState = ReturnType<typeof useCancellationFee>;
