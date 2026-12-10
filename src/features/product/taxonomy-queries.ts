import { QUERY_TIMES } from "@/lib/api/query-client";
import { createListQuery } from "@/lib/api/query-factory";

import { brandKeys } from "./queries";
import { listBrandPage } from "./taxonomy-api";

import type { Brand, BrandPage } from "./taxonomy-schemas";
import type { BrandListParams } from "./taxonomy-api";

/*
 * Dùng chung gốc khoá `brands` với dropdown form sản phẩm (`queries.ts`) để invalidate `.all` làm
 * mới cả hai. Khoá list của màn quản lý luôn khác `list({})` (có `page` / `size`) nên không đụng
 * cache dạng khác của dropdown.
 */

export const useBrandPage = createListQuery<Brand, BrandListParams, BrandPage>(
  brandKeys,
  listBrandPage,
  QUERY_TIMES.master,
);
