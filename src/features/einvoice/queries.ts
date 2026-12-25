import { useQuery } from "@tanstack/react-query";

import { QUERY_TIMES } from "@/lib/api/query-client";
import { createDetailQuery, createListQuery, createQueryKeys } from "@/lib/api/query-factory";

import {
  getEInvoice,
  getRegister,
  getSignature,
  listCorrections,
  listEInvoices,
  listErrorNotices,
  listOrderReturnChoices,
  listProviderCalls,
} from "./api";
import { getEInvoiceSettings, listProviders } from "./settings-api";

import type { ListEInvoiceParams } from "./api";
import type { DateRange } from "@/lib/date-range";
import type { EInvoice, EInvoiceListItem } from "./types";

/** Root `einvoices` — trùng `QUERY_ROOTS.einvoices` để màn đơn hàng làm mới được hoá đơn. */
export const einvoiceKeys = createQueryKeys<ListEInvoiceParams>("einvoices");
export const einvoiceSettingsKeys = { all: ["einvoice-settings"] as const };

export const useEInvoices = createListQuery<EInvoiceListItem, ListEInvoiceParams>(
  einvoiceKeys,
  listEInvoices,
);
/** Hoá đơn `SUBMITTING`: hỏi lại BE vài giây một lần tới khi có kết quả (docs 21 §4.2 bước 6). */
export const SUBMITTING_REFETCH_MS = 5_000;

export const useEInvoice = createDetailQuery<EInvoice>(einvoiceKeys, getEInvoice, {
  // Đang chờ NCC (trừ khi NCC báo không biết giao dịch — chờ Kế toán, BR-05): tự đọc lại
  refetchInterval: (query) =>
    query.state.data?.status === "SUBMITTING" &&
    !query.state.data.warnings.includes("UNKNOWN_TO_PROVIDER")
      ? SUBMITTING_REFETCH_MS
      : false,
});

const sub = (id: string | null | undefined, part: string) => [...einvoiceKeys.all, part, id ?? ""];

export const useProviderCalls = (id: string | null | undefined) =>
  useQuery({
    queryKey: sub(id, "provider-calls"),
    queryFn: ({ signal }) => listProviderCalls(id ?? "", signal),
    enabled: !!id,
    ...QUERY_TIMES.detail,
  });

export const useCorrections = (id: string | null | undefined) =>
  useQuery({
    queryKey: sub(id, "corrections"),
    queryFn: ({ signal }) => listCorrections(id ?? "", signal),
    enabled: !!id,
    ...QUERY_TIMES.detail,
  });

export const useErrorNotices = (id: string | null | undefined, enabled = true) =>
  useQuery({
    queryKey: sub(id, "error-notices"),
    queryFn: ({ signal }) => listErrorNotices(id ?? "", signal),
    enabled: enabled && !!id,
    ...QUERY_TIMES.detail,
  });

/** Chữ ký số trên XML (BO-09) — kiểm lúc Kế toán bấm (`enabled`), không tự gọi mỗi lần mở trang. */
export const useSignature = (id: string | null | undefined, enabled: boolean) =>
  useQuery({
    queryKey: sub(id, "signature"),
    queryFn: ({ signal }) => getSignature(id ?? "", signal),
    enabled: enabled && !!id,
    ...QUERY_TIMES.detail,
  });

export const useRegister = (range: DateRange | null) =>
  useQuery({
    queryKey: [...einvoiceKeys.all, "register", range?.from ?? "", range?.to ?? ""],
    queryFn: ({ signal }) => getRegister(range ?? { from: "", to: "" }, signal),
    enabled: !!range,
    ...QUERY_TIMES.list,
  });

export const useEInvoiceSettings = (enabled = true) =>
  useQuery({
    queryKey: [...einvoiceSettingsKeys.all, "current"],
    queryFn: ({ signal }) => getEInvoiceSettings(signal),
    enabled,
    ...QUERY_TIMES.detail,
  });

export const useEInvoiceProviders = (enabled = true) =>
  useQuery({
    queryKey: [...einvoiceSettingsKeys.all, "providers"],
    queryFn: ({ signal }) => listProviders(signal),
    enabled,
    ...QUERY_TIMES.detail,
  });

/** Yêu cầu trả hàng của đơn — ô chọn "Yêu cầu trả hàng" khi điều chỉnh / ghi hoá đơn giảm vì trả hàng. */
export const useOrderReturnChoices = (orderId: string | null | undefined, enabled = true) =>
  useQuery({
    queryKey: [...einvoiceKeys.all, "order-returns", orderId ?? ""],
    queryFn: ({ signal }) => listOrderReturnChoices(orderId ?? "", signal),
    enabled: enabled && !!orderId,
    ...QUERY_TIMES.list,
  });
