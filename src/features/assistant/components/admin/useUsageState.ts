"use client";

import { parseAsArrayOf, parseAsString, useQueryState } from "nuqs";

import { USAGE_LABELS } from "@/constants/labels-assistant-admin";

import { useUsage } from "../../queries";
import { usageParams } from "../../schemas-admin";
import { defaultUsageRange, filterUsageRows, usageRoles } from "../../selectors-admin";

const LIST = parseAsArrayOf(parseAsString).withDefault([]);

/**
 * Trạng thái "Thống kê trợ lý": khoảng ngày (gửi BE `from` / `to`) và lọc tính năng / vai trò (BE không có tham số →
 * lọc phía FE) đều trên URL (nuqs). Khoảng sai (đảo, quá 92 ngày — `usageParams`, contract §5.2) → báo lỗi ngay và
 * KHÔNG gọi BE (BE sẽ trả 400). Vắng trên URL → 30 ngày gần nhất theo giờ Asia/Ho_Chi_Minh.
 */
export function useUsageState(enabled: boolean) {
  const fallback = defaultUsageRange();
  const [fromParam, setFrom] = useQueryState("from", parseAsString);
  const [toParam, setTo] = useQueryState("to", parseAsString);
  const [features, setFeatures] = useQueryState("feature", LIST);
  const [roleFilter, setRoleFilter] = useQueryState("role", LIST);
  const from = fromParam ?? fallback.from;
  const to = toParam ?? fallback.to;

  const parsed = usageParams.safeParse({ from, to });
  // Ô ngày đang gõ dở / bị xoá báo "" → chưa đủ khoảng, chưa gọi BE
  const rangeError = parsed.success
    ? null
    : !from || !to
      ? USAGE_LABELS.rangeMissing
      : (parsed.error.issues[0]?.message ?? USAGE_LABELS.rangeMissing);
  const query = useUsage(parsed.success ? parsed.data : { from, to }, enabled && parsed.success);

  const allRows = query.data?.rows ?? [];
  const rows = filterUsageRows(allRows, features, roleFilter);
  const hasFilters = features.length > 0 || roleFilter.length > 0;
  const toggle = (list: string[], value: string) =>
    list.includes(value) ? list.filter((item) => item !== value) : [...list, value];

  return {
    query,
    from,
    to,
    range: { from, to },
    rangeError,
    rangeChanged: fromParam !== null || toParam !== null,
    setFrom: (value: string) => void setFrom(value),
    setTo: (value: string) => void setTo(value),
    features,
    roleFilter,
    featureKeys: query.data?.featureKeys ?? [],
    roleOptions: usageRoles(allRows),
    rows,
    allRows,
    hasFilters,
    toggleFeature: (key: string) => void setFeatures(toggle(features, key)),
    toggleRole: (role: string) => void setRoleFilter(toggle(roleFilter, role)),
    clearFeatures: () => void setFeatures(null),
    clearRoles: () => void setRoleFilter(null),
    clearFilters: () => {
      void setFeatures(null);
      void setRoleFilter(null);
    },
    resetAll: () => {
      void setFeatures(null);
      void setRoleFilter(null);
      void setFrom(null);
      void setTo(null);
    },
  };
}

export type UsageState = ReturnType<typeof useUsageState>;
