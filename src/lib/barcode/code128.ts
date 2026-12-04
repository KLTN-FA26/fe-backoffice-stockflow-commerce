/**
 * Mã hoá Code 128 bộ B (ASCII 32–126) thành độ rộng vạch / khoảng trắng tính theo module — cùng chuẩn với nhãn PDF BE in
 * (mã vị trí, LPN). Hàm thuần, không phụ thuộc DOM; vẽ ra SVG ở `components/shared/Code128.tsx`.
 *
 * Bảng mẫu chuẩn ISO/IEC 15417: mỗi ký tự 6 phần tử (vạch, trắng, vạch, trắng, vạch, trắng) tổng 11 module; Stop 7 phần
 * tử tổng 13 module.
 */
const PATTERNS = [
  "212222",
  "222122",
  "222221",
  "121223",
  "121322",
  "131222",
  "122213",
  "122312",
  "132212",
  "221213",
  "221312",
  "231212",
  "112232",
  "122132",
  "122231",
  "113222",
  "123122",
  "123221",
  "223211",
  "221132",
  "221231",
  "213212",
  "223112",
  "312131",
  "311222",
  "321122",
  "321221",
  "312212",
  "322112",
  "322211",
  "212123",
  "212321",
  "232121",
  "111323",
  "131123",
  "131321",
  "112313",
  "132113",
  "132311",
  "211313",
  "231113",
  "231311",
  "112133",
  "112331",
  "132131",
  "113123",
  "113321",
  "133121",
  "313121",
  "211331",
  "231131",
  "213113",
  "213311",
  "213131",
  "311123",
  "311321",
  "331121",
  "312113",
  "312311",
  "332111",
  "314111",
  "221411",
  "431111",
  "111224",
  "111422",
  "121124",
  "121421",
  "141122",
  "141221",
  "112214",
  "112412",
  "122114",
  "122411",
  "142112",
  "142211",
  "241211",
  "221114",
  "413111",
  "241112",
  "134111",
  "111242",
  "121142",
  "121241",
  "114212",
  "124112",
  "124211",
  "411212",
  "421112",
  "421211",
  "212141",
  "214121",
  "412121",
  "111143",
  "111341",
  "131141",
  "114113",
  "114311",
  "411113",
  "411311",
  "113141",
  "114131",
  "311141",
  "411131",
  "211412",
  "211214",
  "211232",
  "2331112",
] as const;

const START_B = 104;
const STOP = 106;

/** Giá trị ký hiệu bộ B của từng ký tự; ký tự ngoài ASCII 32–126 → lỗi (không âm thầm in sai mã). */
export function code128Values(text: string): number[] {
  return Array.from(text, (char) => {
    const code = char.charCodeAt(0);
    if (code < 32 || code > 126)
      throw new RangeError(`Code 128B không mã hoá được ký tự "${char}"`);
    return code - 32;
  });
}

/** Ký hiệu kiểm tra: (Start + Σ giá trị × vị trí) mod 103. */
export function code128Checksum(values: readonly number[]): number {
  return values.reduce((sum, value, index) => sum + value * (index + 1), START_B) % 103;
}

/**
 * Chuỗi độ rộng (module) xen kẽ vạch / trắng, bắt đầu bằng vạch: Start B + dữ liệu + kiểm tra + Stop. Chưa gồm vùng
 * trắng hai bên (quiet zone) — nơi vẽ tự chừa.
 */
export function code128Widths(text: string): number[] {
  const values = code128Values(text);
  const symbols = [START_B, ...values, code128Checksum(values), STOP];
  return symbols.flatMap((symbol) => Array.from(PATTERNS[symbol] ?? "", Number));
}

/**
 * Vạch đã đặt vị trí (theo module, đã chừa vùng trắng `quiet` hai bên) + tổng bề rộng — để vẽ SVG. Lỗi như
 * `code128Widths`.
 */
export function code128Bars(
  text: string,
  quiet = 10,
): { bars: { x: number; width: number }[]; modules: number } {
  const widths = code128Widths(text);
  const starts = widths.reduce<number[]>(
    (acc, width, index) => [...acc, (acc[index] ?? quiet) + width],
    [quiet],
  );
  return {
    // Phần tử chẵn là vạch, lẻ là khoảng trắng
    bars: widths.flatMap((width, index) =>
      index % 2 === 0 ? [{ x: starts[index] ?? quiet, width }] : [],
    ),
    modules: (starts.at(-1) ?? quiet) + quiet,
  };
}

/** Để test kiểm bảng mẫu. */
export const CODE128_PATTERNS: readonly string[] = PATTERNS;
