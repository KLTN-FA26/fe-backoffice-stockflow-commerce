import { parseAsInteger, parseAsString, useQueryStates } from "nuqs";

import type { PrintHistoryParams } from "@/features/print-method/history";

const DEFAULT_SIZE = 20;

/**
 * Bộ lọc lịch sử cấu hình in trên URL (nuqs): `tier`, `method`, `type`, `layout`, `variant`, `material` là tham số BE; đổi lọc thì về
 * trang đầu. Màn khác mở sẵn bằng link (vd `?method=<id>` từ trang cách in, `?variant=<id>` từ tra quy cách,
 * `?material=<id>` từ trang chất liệu in).
 */
export function useHistoryFilters() {
  const [state, setState] = useQueryStates({
    tier: parseAsString,
    method: parseAsString,
    type: parseAsString,
    layout: parseAsString,
    variant: parseAsString,
    material: parseAsString,
    page: parseAsInteger.withDefault(0),
    size: parseAsInteger.withDefault(DEFAULT_SIZE),
  });
  const params: PrintHistoryParams = {
    ...(state.tier && { tier: state.tier }),
    ...(state.method && { printMethodId: state.method }),
    ...(state.type && { printProductTypeId: state.type }),
    ...(state.layout && { printLayout: state.layout }),
    ...(state.variant && { variantId: state.variant }),
    ...(state.material && { printMaterialId: state.material }),
    page: state.page,
    size: state.size,
  };
  const set = (
    key: "tier" | "method" | "type" | "layout" | "variant" | "material",
    value: string | null,
  ) => void setState({ [key]: value, page: null });
  return {
    state,
    params,
    set,
    hasFilters: Boolean(
      state.tier || state.method || state.type || state.layout || state.variant || state.material,
    ),
    reset: () =>
      void setState({
        tier: null,
        method: null,
        type: null,
        layout: null,
        variant: null,
        material: null,
        page: null,
      }),
    setPage: (page: number) => void setState({ page: page === 0 ? null : page }),
    setSize: (size: number) =>
      void setState({ size: size === DEFAULT_SIZE ? null : size, page: null }),
    pageSize: state.size,
  };
}
