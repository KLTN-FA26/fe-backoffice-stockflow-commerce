/** Plate price list (BE `PlatePriceController`, `/plate-prices`): the price of one plate, by print method and product type. */
export const PLATE_PRICE_API = {
  list: "/plate-prices",
  changes: "/plate-prices/changes",
  one: (id: string) => `/plate-prices/${id}`,
} as const;

/** The note column (`varchar(500)`); a price is a whole VND above 0. */
export const PLATE_PRICE_LIMITS = { note: 500 } as const;

export const PLATE_PRICE_CHANGE_ACTIONS = ["CREATE", "UPDATE", "DELETE"] as const;

export const PLATE_PRICE_KEYS = {
  root: "plate-prices",
  list: "list",
  changes: "changes",
} as const;

export const PLATE_PRICE_PAGES = {
  prices: "platePricePage",
  history: "platePriceHistoryPage",
} as const;

export const PLATE_PRICE_COLUMNS = {
  method: "methodName",
  productType: "productTypeName",
  unitPrice: "unitPrice",
  updatedBy: "updatedByName",
  updatedAt: "updatedAt",
  actions: "actions",
  changedAt: "changedAt",
  changedBy: "changedByName",
  action: "action",
  before: "unitPriceBefore",
  after: "unitPriceAfter",
  note: "note",
} as const;
