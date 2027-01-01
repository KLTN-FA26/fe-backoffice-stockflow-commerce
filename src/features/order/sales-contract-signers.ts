/**
 * Người ký hợp đồng (F7 / L14, chủ dự án 03/12/2026; BE-API flow-audit-2026-12-03 "L14 / F7"): điền sẵn từ người đại diện
 * của hai bên; Sale chỉ sửa khi có uỷ quyền. Không để trống MỘT trong hai ô họ tên / chức vụ (BE 400 `NotBlank`); để trống
 * cả hai = quay về người đại diện. Cảnh báo — không chặn — khi chức vụ trông giống tên người (BE `signerWarnings`
 * `TITLE_LOOKS_LIKE_NAME`) hoặc người ký bên bán không phải người đại diện mà thiếu số uỷ quyền. Thuần.
 */

import { z } from "zod";

import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";

import type { SalesContract } from "./sales-contract-schemas";

const S = ORDER_CONTRACT_LABELS.signers;

/**
 * Từ chỉ chức vụ (BE cùng danh sách: Giám đốc, Phó, Trưởng, Chủ tịch, Kế toán, Director, Manager …). So không dấu, chữ
 * thường.
 */
const POSITION_WORDS = [
  "giam doc",
  "pho",
  "truong",
  "chu tich",
  "ke toan",
  "quan ly",
  "uy quyen",
  "dai dien",
  "thanh vien",
  "nhan vien",
  "chu nhiem",
  "to truong",
  "director",
  "manager",
  "ceo",
  "cfo",
  "coo",
  "chairman",
  "president",
  "head",
  "officer",
  "accountant",
  "owner",
] as const;

type Signer = SalesContract["sellerSigner"];
type Party = SalesContract["seller"];

/**
 * Both sides sign through the representative the head of the contract already names, on nobody else's authority and with
 * nothing odd about it: the signers then add nothing to the page.
 */
export function signedByRepresentatives(contract: SalesContract): boolean {
  const same = (signer: Signer, party: Party) =>
    !!signer?.name &&
    signer.name === party.representative &&
    (signer.title || null) === (party.representativeTitle || null) &&
    !signer.authorizationRef;
  return (
    same(contract.sellerSigner, contract.seller) &&
    same(contract.buyerSigner, contract.buyer) &&
    !contract.signerWarnings?.length
  );
}

const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

/**
 * Chức vụ trông giống tên người (L14: "Văn Minh · Hoàng Minh" — họ tên và chức vụ gõ nhầm ô): không chứa từ chức vụ nào,
 * hoặc trùng một họ tên trên hợp đồng. Chỉ để cảnh báo xem trước — BE trả lại `signerWarnings` khi lưu.
 */
export function titleLooksLikeName(
  title: string,
  names: readonly (string | null | undefined)[],
): boolean {
  const value = plain(title);
  if (!value) return false;
  if (names.some((name) => name && plain(name) === value)) return true;
  const padded = ` ${value} `;
  return !POSITION_WORDS.some((word) => padded.includes(` ${word} `) || value.startsWith(word));
}

/** Giá trị form của người ký: đã lưu thì giữ, chưa có thì người đại diện (BE cũ chưa điền sẵn). */
export function signerFormValues(contract: SalesContract) {
  return {
    sellerSignerName: contract.sellerSigner?.name ?? contract.seller.representative ?? "",
    sellerSignerTitle: contract.sellerSigner?.title ?? contract.seller.representativeTitle ?? "",
    authorizationRef: contract.sellerSigner?.authorizationRef ?? "",
    buyerSignerName: contract.buyerSigner?.name ?? contract.buyer.representative ?? "",
    buyerSignerTitle: contract.buyerSigner?.title ?? contract.buyer.representativeTitle ?? "",
  };
}

interface SignerFields {
  sellerSignerName?: string | null;
  sellerSignerTitle?: string | null;
  buyerSignerName?: string | null;
  buyerSignerTitle?: string | null;
}

/** BE `NotBlank`: một trong hai ô trống → lỗi ở ô trống (để trống cả hai = người đại diện). */
export function refineSigners(form: SignerFields, ctx: z.RefinementCtx) {
  const pairs = [
    ["sellerSignerName", "sellerSignerTitle"],
    ["buyerSignerName", "buyerSignerTitle"],
  ] as const;
  for (const [nameKey, titleKey] of pairs) {
    const name = form[nameKey]?.trim() ?? "";
    const title = form[titleKey]?.trim() ?? "";
    if (!name !== !title)
      ctx.addIssue({ code: "custom", path: [name ? titleKey : nameKey], message: S.bothRequired });
  }
}

/** Ô form → mã cảnh báo BE (`signerWarnings[].field`). */
export const SIGNER_WARNING_FIELD = {
  "sellerSigner.title": "sellerSignerTitle",
  "buyerSigner.title": "buyerSignerTitle",
  "sellerSigner.authorizationRef": "authorizationRef",
} as const;

/** Câu cảnh báo của một mã BE (`signerWarnings[].code`); mã lạ → null (không hiện). */
export function signerWarningText(code: string): string | null {
  if (code === "TITLE_LOOKS_LIKE_NAME") return S.titleLooksLikeName;
  if (code === "SELLER_SIGNER_WITHOUT_AUTHORIZATION") return S.sellerWithoutAuthorization;
  return null;
}

const AWAITING_SIGNATURE: readonly string[] = ["DRAFT", "SENT", "CUSTOMER_SIGNED"];

/**
 * L16: hợp đồng còn chờ chữ ký — "Hạn ký" chỉ hiện lúc này. BE `signingPending`; BE cũ chưa trả thì suy từ trạng thái
 * (nháp, đã gửi, khách đã ký).
 */
export function signingPending(
  contract: Pick<SalesContract, "signingPending" | "status">,
): boolean {
  return contract.signingPending ?? AWAITING_SIGNATURE.includes(contract.status);
}
