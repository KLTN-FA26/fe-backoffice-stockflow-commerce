/**
 * API thương hiệu cho màn quản lý (BE `ProductTaxonomyController`). Parse zod tại biên.
 * `listAllBrands` phục vụ ô chọn thương hiệu của form sản phẩm (`listBrands` trong `api.ts`).
 * Danh mục đã bỏ (docs open-questions A12, 2026-12-10).
 */
import { PAGE_SIZE, TAXONOMY_LIMITS } from "@/constants";
import { api } from "@/lib/api/client";

import { toBrandCreateRequest, toBrandUpdateRequest } from "./taxonomy-input-schemas";
import { beBrandPageSchema, beBrandSchema } from "./taxonomy-schemas";

import type { Brand, BrandPage } from "./taxonomy-schemas";
import type { BrandFormValues } from "./taxonomy-input-schemas";

const enc = encodeURIComponent;
const BRANDS_PATH = "/brands";

export interface BrandListParams {
  /** Trang đánh số từ 0; `size` tối đa 200 (`Pages.MAX_PAGE_SIZE`, vượt → 400). */
  page?: number;
  size?: number;
  /** Khớp `name` hoặc `code` (contains, không phân biệt hoa thường). */
  q?: string;
  active?: boolean;
  /** Whitelist BE: `name`, `code`, `createdAt` — dạng `field,asc`. */
  sort?: string;
  [key: string]: unknown;
}

export async function listBrandPage(
  params: BrandListParams,
  signal?: AbortSignal,
): Promise<BrandPage> {
  const { data } = await api.get<unknown>(BRANDS_PATH, {
    params: {
      page: params.page,
      size: params.size,
      q: params.q || undefined,
      active: params.active,
      sort: params.sort,
    },
    signal,
  });
  return beBrandPageSchema.parse(data);
}

export async function createBrand(values: BrandFormValues): Promise<Brand> {
  const { data } = await api.post<unknown>(BRANDS_PATH, toBrandCreateRequest(values));
  return beBrandSchema.parse(data);
}

export async function updateBrand(input: {
  brandId: string;
  values: BrandFormValues;
}): Promise<Brand> {
  const { data } = await api.put<unknown>(
    `${BRANDS_PATH}/${enc(input.brandId)}`,
    toBrandUpdateRequest(input.values),
  );
  return beBrandSchema.parse(data);
}

/** Kết quả tải đủ các trang; `truncated` = BE còn nhiều trang hơn mức chặn nên danh sách bị cắt. */
export interface AllPages<T> {
  rows: T[];
  truncated: boolean;
}

/**
 * Tải mọi trang cho ô chọn: trang đầu cho biết `totalPages`, các trang còn lại tải song song
 * (không chờ nối tiếp). Các trang không cùng một snapshot — bản ghi thêm / ngưng giữa hai request
 * làm lệch offset: một dòng có thể bị lặp (khử trùng theo id để ô chọn không trùng `key`) hoặc bị
 * sót (không bù được) — dòng sót hiện lại ở lần tải sau. Vượt `maxLookupPages` thì cắt và báo `truncated` để UI cảnh báo.
 */
async function fetchAllPages<T>(
  fetchPage: (page: number) => Promise<{ items: T[]; hasNext: boolean; totalPages: number }>,
  idOf: (row: T) => string,
): Promise<AllPages<T>> {
  const first = await fetchPage(0);
  const truncated = first.hasNext && first.totalPages > TAXONOMY_LIMITS.maxLookupPages;
  if (truncated) {
    console.warn(
      `[taxonomy] ${first.totalPages} trang vượt mức chặn ${TAXONOMY_LIMITS.maxLookupPages} — danh sách bị cắt`,
    );
  }
  const pageCount = first.hasNext ? Math.min(first.totalPages, TAXONOMY_LIMITS.maxLookupPages) : 1;
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, pageCount - 1) }, (_, i) => fetchPage(i + 1)),
  );
  const byId = new Map<string, T>();
  for (const row of [first, ...rest].flatMap((p) => p.items)) {
    if (!byId.has(idOf(row))) byId.set(idOf(row), row);
  }
  return { rows: [...byId.values()], truncated };
}

type LookupParams = Pick<BrandListParams, "q" | "active" | "sort">;

export async function listAllBrands(
  params: LookupParams,
  signal?: AbortSignal,
): Promise<AllPages<Brand>> {
  return fetchAllPages(
    (page) => listBrandPage({ ...params, page, size: PAGE_SIZE.masterData }, signal),
    (brand) => brand.brandId,
  );
}
