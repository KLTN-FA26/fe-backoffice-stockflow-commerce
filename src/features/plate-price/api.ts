import { PLATE_PRICE_API as A } from "@/constants/plate-price";

import { api } from "@/lib/api/client";

import { platePriceInput } from "./form-schemas";
import { platePriceChangePage, platePriceListDto } from "./schemas";

import type { PlatePriceInput } from "./types";

export async function getPlatePrices(signal?: AbortSignal) {
  const { data } = await api.get<unknown>(A.list, { signal });
  return platePriceListDto.parse(data);
}

/** Creates (`version` null) or changes one price; the BE prices the sets that were waiting for it right after. */
export async function savePlatePrice(body: PlatePriceInput) {
  const { data } = await api.put<unknown>(A.list, platePriceInput.parse(body));
  return platePriceListDto.parse(data);
}

/** Sets already priced keep their cost. */
export async function removePlatePrice({ id, version }: { id: string; version: number }) {
  const { data } = await api.delete<unknown>(A.one(id), { params: { version } });
  return platePriceListDto.parse(data);
}

export async function getPlatePriceChanges(page: number, size: number, signal?: AbortSignal) {
  const { data } = await api.get<unknown>(A.changes, { params: { page, size }, signal });
  return platePriceChangePage.parse(data);
}
