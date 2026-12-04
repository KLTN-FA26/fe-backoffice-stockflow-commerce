import { screen } from "@testing-library/react";

import { CUSTOMER_ID, SKU } from "../__fixtures__/quote-ds02";

type User = { click: (el: Element) => Promise<void> };

/** A design project of the demo customer (flow audit 2026-12-03 §2): a quote is drawn up for one. */
export const PROJECT_ID = "e1000000-0000-4000-8000-0000000000aa";
export const PROJECT_NAME = "Ly logo xanh 2026";

/** CustomerProjectsService response with approved designs and their SKUs. */
export function projectRoutes(skus: readonly string[] = [SKU]) {
  return {
    [`/customers/${CUSTOMER_ID}/design-projects`]: () => [
      {
        id: PROJECT_ID,
        name: PROJECT_NAME,
        status: "ACTIVE",
        defaultProject: false,
        approvedDesigns: skus.map((sku) => ({
          id: sku,
          name: sku,
          customerSku: sku,
          unitsPerCarton: 1000,
        })),
      },
    ],
  };
}

/** Picks the design project of a new quote in the form. */
export async function pickProject(user: User, name = PROJECT_NAME) {
  await user.click(await screen.findByRole("combobox", { name: "Dự án thiết kế" }));
  await user.click(await screen.findByRole("option", { name: new RegExp(name) }));
}
