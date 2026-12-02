"use client";

import { useEffect, useState } from "react";

import { ASSISTANT_LIMITS } from "@/constants/assistant";
import { ASSISTANT_STREAM_CLIENT_CODES } from "@/constants/assistant-stream";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";

import { assistantErrorMessage } from "../selectors";

/** Mã lỗi của chính trợ lý (`ASSISTANT_*`): không phải lỗi nghiệp vụ, không có gì để giải thích. */
const ASSISTANT_CODE_PREFIX = "ASSISTANT_";
/** Mã `ApiError` tự đặt khi BE không trả mã (`HTTP_<status>`): không phải từ chối nghiệp vụ. */
const GENERIC_CODE = /^HTTP_\d{3}$/;
const UNAUTHENTICATED = 401;

/** Một lỗi gần đây: mã BE (dòng phụ, mono) và câu báo người dùng đã thấy (dòng chính). */
export interface RecentError {
  code: string;
  message: string;
}

/**
 * Lỗi đáng ghi vào "Lỗi gần đây": có mã BE thật, không phải phiên hết hạn, không phải mất mạng, không phải lỗi của
 * chính trợ lý.
 *
 * `ApiError` không mang URL của request (client gỡ `AxiosError` trước khi interceptor này thấy lỗi), nên "bỏ lỗi của
 * chính `/assistant`" lọc theo mã: mọi mã `ASSISTANT_*`. Mã dùng chung (vd `RATE_LIMITED`) vẫn được ghi.
 */
export function shouldRecordError(error: unknown): error is ApiError {
  if (!(error instanceof ApiError)) return false;
  if (error.status === UNAUTHENTICATED || !error.code) return false;
  if (error.code.startsWith(ASSISTANT_CODE_PREFIX)) return false;
  return error.code !== ASSISTANT_STREAM_CLIENT_CODES.network && !GENERIC_CODE.test(error.code);
}

/** Thêm lỗi lên đầu, không trùng mã (bản mới thay bản cũ), giữ tối đa `max` lỗi mới nhất. Hàm thuần. */
export function pushRecentError(
  list: readonly RecentError[],
  entry: RecentError,
  max: number = ASSISTANT_LIMITS.recentErrors,
): RecentError[] {
  return [entry, ...list.filter((item) => item.code !== entry.code)].slice(0, max);
}

/**
 * Gắn một interceptor CHỈ QUAN SÁT vào `api.interceptors.response` khi `enabled`, gỡ (`eject`) khi tắt / unmount
 * (kế hoạch v2 §1b, 4.9). Lỗi được trả về NGUYÊN VẸN (`Promise.reject(error)`): toast, retry và mọi xử lý cũ không đổi.
 * `client.ts`, `query-factory.ts`, `Toast.tsx` không sửa dòng nào.
 */
export function useRecentErrors(enabled: boolean): readonly RecentError[] {
  const [errors, setErrors] = useState<readonly RecentError[]>([]);
  useEffect(() => {
    if (!enabled) return;
    const id = api.interceptors.response.use(undefined, (error: unknown) => {
      if (shouldRecordError(error)) {
        const entry = { code: error.code, message: assistantErrorMessage(error) };
        setErrors((current) => pushRecentError(current, entry));
      }
      return Promise.reject(error);
    });
    return () => api.interceptors.response.eject(id);
  }, [enabled]);
  return errors;
}
