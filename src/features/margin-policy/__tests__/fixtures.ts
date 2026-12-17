/**
 * BE-shaped payloads of `MarginPolicyController` (Jackson `non_null`: null fields are absent). Type ids and names are
 * the seed's (`V20270410000200`), the company row the seed's (`V20270420000100`).
 */
import { marginChangeDto } from "../schemas";

export const CUP_PET = "a4280ab1-b689-176c-99a8-d17344c849d6";
export const CUP_PP = "e291dadd-b41c-a222-d85c-2bce40a1d00d";

export const policy = {
  defaults: {
    minMarkupPercent: 10.0,
    targetMarkupPercent: 30.0,
    suggestedPriceStep: 1,
    costValidityDays: 30,
    costExpiryNoticeDays: 7,
    costDigestTime: "08:00",
    costRequestDueHours: 8,
    priceReviewDueHours: 8,
    version: 3,
  },
  productTypes: [
    {
      printProductTypeId: CUP_PET,
      code: "CUP_PET",
      name: "Ly nhựa PET",
      shape: "CUP",
      status: "ACTIVE",
    },
    {
      printProductTypeId: CUP_PP,
      code: "CUP_PP",
      name: "Ly nhựa PP",
      shape: "CUP",
      status: "INACTIVE",
      pair: { minMarkupPercent: 15, targetMarkupPercent: 40, version: 2 },
    },
  ],
};

export function rawChange(values: Record<string, unknown>) {
  return {
    id: "c1",
    layer: "DEFAULT",
    field: "MARKUP",
    changedBy: "u1",
    changedByName: "Quản lý KD",
    changedAt: "2026-12-18T02:00:00Z",
    ...values,
  };
}

/** A change row as the screen reads it (parsed: absent fields are null). */
export const change = (values: Record<string, unknown>) => marginChangeDto.parse(rawChange(values));

export const impact = {
  draftQuotes: 4,
  tiersNewlyBelowFloor: 1,
  tiersNoLongerBelowFloor: 0,
  tiersNewlyBelowSuggested: 2,
  quotes: [
    {
      quoteId: "q1",
      quoteNumber: "BG-2612-0001",
      customerName: "Công ty A",
      tiers: [
        {
          sku: "SKU-PET-01",
          cartons: 10,
          unitPrice: 1200,
          zoneBefore: "DISCRETION",
          zoneAfter: "BELOW_FLOOR",
          floorBefore: 1100,
          floorAfter: 1250,
          suggestedBefore: 1300,
          suggestedAfter: 1400,
        },
        {
          sku: "SKU-PET-01",
          cartons: 50,
          unitPrice: 1300,
          zoneBefore: "AT_OR_ABOVE_SUGGESTED",
          zoneAfter: "DISCRETION",
          floorBefore: 1100,
          floorAfter: 1250,
          suggestedBefore: 1300,
          suggestedAfter: 1400,
        },
      ],
    },
  ],
};
