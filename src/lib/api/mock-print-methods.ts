/**
 * The print methods as BE `GET /print-methods` answers them (`PrintMethodResponse`), from the seed
 * `V20270410000200__product_print_methods_seed.sql`. One list for every reader in mock mode: the print method screens
 * (`features/print-method`), the producer's method choice (`?status=ACTIVE`) and the plate sets' method names
 * (`lib/references/print-method-names`). No matrix cells and no usage: the seed's matrix is not mocked.
 */

interface SeedMethod {
  code: string;
  name: string;
  inkMode: "SPOT" | "PROCESS_SPOT";
  maxColours: number;
  whiteInk: boolean;
  whiteCounts: boolean;
  whiteUnderbase: boolean;
  toneMode: "SOLID" | "PHOTO";
  minLineMm: number;
  minTextPt: number;
  minReverseLineMm: number;
  minReverseTextPt: number;
  specialInks: boolean;
  sortOrder: number;
}

const SEED: readonly SeedMethod[] = [
  {
    code: "SCREEN",
    name: "In lụa",
    inkMode: "SPOT",
    maxColours: 3,
    whiteInk: true,
    whiteCounts: true,
    whiteUnderbase: true,
    toneMode: "SOLID",
    minLineMm: 0.35,
    minTextPt: 8,
    minReverseLineMm: 0.5,
    minReverseTextPt: 10,
    specialInks: true,
    sortOrder: 10,
  },
  {
    code: "DRY_OFFSET",
    name: "In offset khô",
    inkMode: "SPOT",
    maxColours: 6,
    whiteInk: true,
    whiteCounts: true,
    whiteUnderbase: false,
    toneMode: "SOLID",
    minLineMm: 0.18,
    minTextPt: 6,
    minReverseLineMm: 0.25,
    minReverseTextPt: 8,
    specialInks: false,
    sortOrder: 20,
  },
  {
    code: "OFFSET",
    name: "In offset",
    inkMode: "PROCESS_SPOT",
    maxColours: 6,
    whiteInk: false,
    whiteCounts: false,
    whiteUnderbase: false,
    toneMode: "PHOTO",
    minLineMm: 0.1,
    minTextPt: 6,
    minReverseLineMm: 0.15,
    minReverseTextPt: 7,
    specialInks: true,
    sortOrder: 30,
  },
  {
    code: "FLEXO",
    name: "In flexo",
    inkMode: "PROCESS_SPOT",
    maxColours: 6,
    whiteInk: true,
    whiteCounts: true,
    whiteUnderbase: true,
    toneMode: "PHOTO",
    minLineMm: 0.15,
    minTextPt: 6,
    minReverseLineMm: 0.25,
    minReverseTextPt: 8,
    specialInks: false,
    sortOrder: 40,
  },
];

export const MOCK_PRINT_METHODS = SEED.map((method, index) => ({
  id: `00000000-0000-4000-8000-0000000000${String(index + 1).padStart(2, "0")}`,
  ...method,
  status: "ACTIVE" as const,
  version: 0,
  overLimitPolicy: "BLOCK",
  taperedCupArtwork: "FLAT_DEVELOPED",
  cells: [],
}));

/** `status` narrows like the BE (`ACTIVE` / `INACTIVE`); absent = every method. */
export function mockPrintMethods(status: string | undefined) {
  return status
    ? MOCK_PRINT_METHODS.filter((method) => method.status === status)
    : MOCK_PRINT_METHODS;
}
