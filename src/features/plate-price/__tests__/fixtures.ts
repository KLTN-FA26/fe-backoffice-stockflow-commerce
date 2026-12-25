/** BE-shaped payloads of `PlatePriceController` (Jackson `non_null`: null fields are absent). */

export const CUP_PET = "a4280ab1-b689-176c-99a8-d17344c849d6";
export const CUP_PP = "e291dadd-b41c-a222-d85c-2bce40a1d00d";
export const GENERAL_ID = "99999999-0000-4000-8000-000000000001";
export const OWN_ID = "99999999-0000-4000-8000-000000000002";

export const priceList = {
  methods: [
    {
      code: "FLEXO",
      name: "In flexo",
      status: "ACTIVE",
      plateReuse: "REUSABLE",
      waitingSets: 0,
      general: {
        id: GENERAL_ID,
        unitPrice: 500000,
        version: 2,
        updatedAt: "2026-12-23T02:00:00Z",
        updatedByName: "Quản lý KD",
      },
      byProductType: [
        {
          id: OWN_ID,
          productTypeId: CUP_PET,
          productTypeName: "Ly nhựa PET",
          unitPrice: 600000,
          version: 0,
          updatedAt: "2026-12-23T02:00:00Z",
        },
      ],
    },
    {
      code: "DRY_OFFSET",
      name: "In offset khô",
      status: "ACTIVE",
      plateReuse: "REUSABLE",
      waitingSets: 2,
      byProductType: [],
    },
  ],
  productTypes: [
    { id: CUP_PET, code: "CUP_PET", name: "Ly nhựa PET", shape: "CUP", status: "ACTIVE" },
    { id: CUP_PP, code: "CUP_PP", name: "Ly nhựa PP", shape: "CUP", status: "ACTIVE" },
  ],
};

export const change = {
  id: "c1",
  action: "UPDATE",
  methodCode: "FLEXO",
  methodName: "In flexo",
  unitPriceBefore: 450000,
  unitPriceAfter: 500000,
  note: "Giá xưởng tăng",
  changedAt: "2026-12-23T02:00:00Z",
  changedByName: "Quản lý KD",
};
