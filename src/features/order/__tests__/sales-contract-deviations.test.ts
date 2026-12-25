import { describe, expect, it } from "vitest";

import { contractDraft } from "../__fixtures__/contract";
import { contractDeviations } from "../sales-contract-deviations";
import { salesContractDtoSchema } from "../sales-contract-schemas";

const STANDARD = {
  penaltyPercent: 8,
  quantityTolerancePercent: 5,
  warrantyMonths: 6,
  shortfallChoiceDays: 7,
  failedDeliveryFeeClause: true,
};
const contract = (overrides: Record<string, unknown>) =>
  salesContractDtoSchema.parse({ ...contractDraft, standardTerms: STANDARD, ...overrides });

/** BR-28 (docs 14): the six ways BE `ContractAgreement.deviates` counts, no more and no fewer. */
describe("contractDeviations", () => {
  it("a contract that follows the standard, or leaves a term to it, has none", () => {
    expect(contractDeviations(contract({}))).toEqual([]);
    expect(contractDeviations(contract(STANDARD))).toEqual([]);
  });

  it("names each term that departs, with the contract's value and the standard one", () => {
    const deviations = contractDeviations(
      contract({
        penaltyPercent: 0,
        quantityTolerancePercent: 10,
        warrantyMonths: 12,
        shortfallChoiceDays: 14,
        failedDeliveryFeeClause: false,
        specialTerms: "Giao buổi sáng.",
      }),
    );
    expect(deviations.map(({ term, value, standard }) => [term, value, standard])).toEqual([
      ["penaltyPercent", "0", "8"],
      ["quantityTolerancePercent", "10", "5"],
      ["warrantyMonths", "12", "6"],
      ["shortfallChoiceDays", "14", "7"],
      ["failedDeliveryFeeClause", "Không", "Có"],
      ["specialTerms", "Giao buổi sáng.", "không có"],
    ]);
  });

  it("an older BE sends no standard: the figures are not compared, the default days and the clauses are", () => {
    const deviations = contractDeviations(
      contract({ standardTerms: undefined, penaltyPercent: 3, shortfallChoiceDays: 14 }),
    );
    expect(deviations.map(({ term, standard }) => [term, standard])).toEqual([
      ["shortfallChoiceDays", "7"],
    ]);
  });
});
