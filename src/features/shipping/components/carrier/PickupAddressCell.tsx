"use client";

import { useState } from "react";

import {
  fetchAddressPlace,
  geoOfPlace,
  matchDivisionByName,
  useAddressSuggestions,
} from "@/lib/references/address-suggestions";
import { useVnProvinces } from "@/lib/references/vn-divisions";

import { withPickedPlace, withTypedAddress } from "@/features/shipping/carrier-pickup-rows";
import { REQUIRED } from "@/features/shipping/carrier-row-core";

import { AddressAutocomplete } from "@/components/shared/AddressAutocomplete";

import { FieldError } from "../primitives";

import type { PickupPointRow } from "@/features/shipping/carrier-pickup-rows";

/**
 * Ô địa chỉ lấy hàng của một dòng (kltn-docs 09 BR-29, 18 BR-13) — địa chỉ này là địa chỉ hãng từ chối ngày 30/11/2026
 * (không định vị được). Gõ từ 3 ký tự thì gợi ý địa chỉ Goong; chọn một gợi ý thì dòng giữ toạ độ (gửi hãng khi đặt xe)
 * và tỉnh được điền nếu tên khớp đúng một tỉnh của danh mục. Gõ lại chữ thì bỏ toạ độ. Không có gợi ý = ô nhập thường.
 */
export function PickupAddressCell({
  row,
  label,
  placeholder,
  maxLength,
  error,
  setRow,
  updateRow,
}: {
  row: PickupPointRow;
  label: string;
  placeholder: string;
  maxLength: number;
  error?: string;
  /** Đổi dòng theo bản đang hiện (gõ chữ). */
  setRow: (next: PickupPointRow) => void;
  /** Đổi dòng theo bản mới nhất (kết quả tới sau lời gọi chi tiết). */
  updateRow: (update: (current: PickupPointRow) => PickupPointRow) => void;
}) {
  // Chỉ hỏi gợi ý khi người dùng đang gõ ô này — không cho địa chỉ đã lưu lúc mở bảng, không cho chữ vừa chọn.
  const [typing, setTyping] = useState(false);
  const suggestions = useAddressSuggestions(row.address, typing);
  const provinces = useVnProvinces();
  const provinceOptions = (provinces.data ?? []).map((p) => ({
    value: String(p.code),
    label: p.name,
  }));
  return (
    <td className="px-1.5 py-1 align-top">
      <AddressAutocomplete
        ariaLabel={label}
        value={row.address}
        placeholder={placeholder}
        maxLength={maxLength}
        hasError={!!error}
        located={row.geo !== null}
        suggestions={suggestions.data ?? []}
        onChange={(text) => {
          setTyping(true);
          setRow(withTypedAddress(row, text));
        }}
        onPick={(picked) => {
          setTyping(false);
          setRow(withTypedAddress(row, picked.description));
          void fetchAddressPlace(picked.placeId).then((place) => {
            if (!place) return;
            const province = matchDivisionByName(place.provinceName, provinceOptions);
            updateRow((current) =>
              withPickedPlace(current, picked.description, geoOfPlace(place), province),
            );
          });
        }}
      />
      <FieldError>{error && error !== REQUIRED ? error : undefined}</FieldError>
    </td>
  );
}
