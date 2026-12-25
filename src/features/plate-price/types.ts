import type { platePriceForm, platePriceInput } from "./form-schemas";
import type {
  platePriceChangeDto,
  platePriceDto,
  platePriceListDto,
  platePriceMethodDto,
} from "./schemas";
import type { z } from "zod";

export type PlatePrice = z.infer<typeof platePriceDto>;
export type PlatePriceMethod = z.infer<typeof platePriceMethodDto>;
export type PlatePriceList = z.infer<typeof platePriceListDto>;
export type PlatePriceChange = z.infer<typeof platePriceChangeDto>;
export type PlatePriceForm = z.input<ReturnType<typeof platePriceForm>>;
export type PlatePriceFormOutput = z.output<ReturnType<typeof platePriceForm>>;
export type PlatePriceInput = z.infer<typeof platePriceInput>;

/** One line of the table: a method's general price (`productTypeId` null) or a product type's own. */
export interface PlatePriceRow {
  key: string;
  methodCode: string;
  methodName: string;
  active: boolean;
  productTypeId: string | null;
  productTypeName: string;
  /** Null = the method has no general price. */
  price: PlatePrice | null;
  unitPrice: number | null;
  updatedByName: string | null;
  updatedAt: string | null;
  /** Said once, on the method's general line. */
  waitingSets: number;
}
export type PricedRow = PlatePriceRow & { price: PlatePrice };
