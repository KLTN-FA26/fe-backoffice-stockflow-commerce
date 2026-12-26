import {
  Alfa_Slab_One,
  Amatic_SC,
  Be_Vietnam_Pro,
  Bungee,
  Dancing_Script,
  Great_Vibes,
  Lobster,
  Mali,
  Montserrat,
  Oswald,
  Pacifico,
  Playfair_Display,
  Roboto_Slab,
  Yeseva_One,
} from "next/font/google";

import type { TextFonts } from "@/features/design-library/text/fonts";

// Phông chữ của studio, cùng 14 phông và cùng cách khai với storefront (`src/app/(studio)/design/fonts.ts`) để mẫu soạn ở
// đây hiện y như trong studio. Chỉ các trang Kho mẫu import: next/font không chạy trong Vitest, và back-office không phải
// tải 14 họ phông cho mọi trang. `latin` đi cùng `vietnamese` vì bộ `vietnamese` của Google chỉ có chữ có dấu. `preload:
// false`: trình duyệt chỉ tải phông mà mẫu đang hiện dùng. Tham số phải là giá trị viết thẳng (next/font đọc tĩnh).

// Phông tĩnh: liệt kê từng độ đậm và kiểu nghiêng.
const beVietnamPro = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "700"],
  style: ["normal", "italic"],
  display: "swap",
  preload: false,
});
const lobster = Lobster({
  subsets: ["latin", "vietnamese"],
  weight: "400",
  display: "swap",
  preload: false,
});
const pacifico = Pacifico({
  subsets: ["latin", "vietnamese"],
  weight: "400",
  display: "swap",
  preload: false,
});
const amaticSc = Amatic_SC({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "700"],
  display: "swap",
  preload: false,
});
const mali = Mali({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "700"],
  style: ["normal", "italic"],
  display: "swap",
  preload: false,
});
const yesevaOne = Yeseva_One({
  subsets: ["latin", "vietnamese"],
  weight: "400",
  display: "swap",
  preload: false,
});
const greatVibes = Great_Vibes({
  subsets: ["latin", "vietnamese"],
  weight: "400",
  display: "swap",
  preload: false,
});
const alfaSlabOne = Alfa_Slab_One({
  subsets: ["latin", "vietnamese"],
  weight: "400",
  display: "swap",
  preload: false,
});
const bungee = Bungee({
  subsets: ["latin", "vietnamese"],
  weight: "400",
  display: "swap",
  preload: false,
});

// Phông biến thiên: một file đủ thường và đậm.
const montserrat = Montserrat({
  subsets: ["latin", "vietnamese"],
  style: ["normal", "italic"],
  display: "swap",
  preload: false,
});
const playfairDisplay = Playfair_Display({
  subsets: ["latin", "vietnamese"],
  style: ["normal", "italic"],
  display: "swap",
  preload: false,
});
const robotoSlab = Roboto_Slab({
  subsets: ["latin", "vietnamese"],
  display: "swap",
  preload: false,
});
const oswald = Oswald({
  subsets: ["latin", "vietnamese"],
  display: "swap",
  preload: false,
});
const dancingScript = Dancing_Script({
  subsets: ["latin", "vietnamese"],
  display: "swap",
  preload: false,
});

/** `bold` / `italic` chỉ đúng khi họ phông có mặt chữ 700 / nghiêng thật (BE `PrintFont`, BR-28). */
export const STUDIO_FONTS: TextFonts = {
  "be-vietnam-pro": {
    label: "Be Vietnam Pro",
    family: beVietnamPro.style.fontFamily,
    bold: true,
    italic: true,
  },
  montserrat: {
    label: "Montserrat",
    family: montserrat.style.fontFamily,
    bold: true,
    italic: true,
  },
  "roboto-slab": {
    label: "Roboto Slab",
    family: robotoSlab.style.fontFamily,
    bold: true,
    italic: false,
  },
  "playfair-display": {
    label: "Playfair Display",
    family: playfairDisplay.style.fontFamily,
    bold: true,
    italic: true,
  },
  oswald: { label: "Oswald", family: oswald.style.fontFamily, bold: true, italic: false },
  "dancing-script": {
    label: "Dancing Script",
    family: dancingScript.style.fontFamily,
    bold: true,
    italic: false,
  },
  lobster: { label: "Lobster", family: lobster.style.fontFamily, bold: false, italic: false },
  pacifico: { label: "Pacifico", family: pacifico.style.fontFamily, bold: false, italic: false },
  "amatic-sc": { label: "Amatic SC", family: amaticSc.style.fontFamily, bold: true, italic: false },
  "yeseva-one": {
    label: "Yeseva One",
    family: yesevaOne.style.fontFamily,
    bold: false,
    italic: false,
  },
  mali: { label: "Mali", family: mali.style.fontFamily, bold: true, italic: true },
  "great-vibes": {
    label: "Great Vibes",
    family: greatVibes.style.fontFamily,
    bold: false,
    italic: false,
  },
  "alfa-slab-one": {
    label: "Alfa Slab One",
    family: alfaSlabOne.style.fontFamily,
    bold: false,
    italic: false,
  },
  bungee: { label: "Bungee", family: bungee.style.fontFamily, bold: false, italic: false },
};
