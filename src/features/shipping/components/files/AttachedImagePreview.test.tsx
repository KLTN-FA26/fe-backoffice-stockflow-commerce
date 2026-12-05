/**
 * Xem ảnh của file đính kèm: ô nhỏ chỉ cho file ảnh, xem lớn (trước / sau, ←/→, Esc, Tải xuống), xem trước ảnh vừa chọn
 * (link blob, thu hồi khi bỏ / đóng), ô bằng chứng giao hàng dùng chung.
 */
import { configure, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SHIPPING_FILE_LABELS as L } from "@/constants/shipping-files";

import {
  SHIPPING_ACTORS as ACTORS,
  mockShippingApi,
  renderShippingScreen,
} from "../../__fixtures__/render";
import { AttachedFilesCard } from "./AttachedFilesCard";
import { UploadBox } from "./UploadBox";
import { OutcomeEvidenceField } from "../shipment/OutcomeEvidenceField";

import type { OutcomeEvidence } from "@/features/shipping/useOutcomeEvidence";

configure({ asyncUtilTimeout: 5000 });

const SHIPMENT = "sh-1";
const BASE = `/fulfillment/shipments/${SHIPMENT}/pod-files`;
const ID = { a: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", b: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb" };
const PDF_ID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const urlOf = (id: string) =>
  `https://bucket.s3.amazonaws.com/documents/${id}.png?X-Amz-Signature=S`;
const FAR_FUTURE = "2099-01-01T00:00:00Z";

const row = (fileId: string, fileName: string, contentType: string) => ({
  fileId,
  fileName,
  contentType,
  sizeBytes: 2_200_000,
  uploadedBy: "33333333-3333-4333-8333-333333333333",
  uploadedAt: "2026-11-17T13:24:10Z",
});
const A = row(ID.a, "giaohang-tc.png", "image/png");
const B = row(ID.b, "bien-ban-2.jpg", "image/jpeg");
const P = row(PDF_ID, "bien-ban.pdf", "application/pdf");

function renderCard(listed: unknown[], failLinks = false) {
  const links = Object.fromEntries(
    [ID.a, ID.b, PDF_ID].map((id) => [
      `${BASE}/${id}/download-url`,
      () => {
        if (failLinks) throw new Error("boom");
        return { url: urlOf(id), expiresAt: FAR_FUTURE };
      },
    ]),
  );
  const spies = mockShippingApi(ACTORS.warehouseStaff, { get: { [BASE]: () => listed, ...links } });
  renderShippingScreen(<AttachedFilesCard kind="pod" ownerId={SHIPMENT} canUpload={false} />);
  return spies;
}

beforeEach(() => {
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe("ô ảnh nhỏ trong danh sách", () => {
  it("chỉ file ảnh có ô ảnh (lấy link một lần, lười); PDF giữ biểu tượng", async () => {
    const spies = renderCard([A, P]);
    const open = await screen.findByRole("button", { name: L.common.viewImage(A.fileName) });
    const img = await waitFor(() => {
      const found = open.querySelector("img");
      expect(found).not.toBeNull();
      return found as HTMLImageElement;
    });
    expect(img).toHaveAttribute("src", urlOf(ID.a));
    expect(img).toHaveAttribute("loading", "lazy");
    expect(screen.queryByRole("button", { name: L.common.viewImage(P.fileName) })).toBeNull();
    const calls = spies.get.mock.calls.map(([url]) => url);
    expect(calls.filter((u) => u === `${BASE}/${ID.a}/download-url`)).toHaveLength(1);
    expect(calls).not.toContain(`${BASE}/${PDF_ID}/download-url`);
  });

  it("link lỗi → biểu tượng file, không báo lỗi", async () => {
    renderCard([A], true);
    const open = await screen.findByRole("button", { name: L.common.viewImage(A.fileName) });
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(open.querySelector("img")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("xem ảnh lớn", () => {
  it("bấm ảnh mở hộp xem; Sau / Trước đổi ảnh; ←/→ đổi ảnh; Esc đóng", async () => {
    const user = userEvent.setup();
    renderCard([A, P, B]);
    await user.click(await screen.findByRole("button", { name: L.common.viewImage(A.fileName) }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(L.common.viewer.counter(1, 2))).toBeInTheDocument();
    expect(await within(dialog).findByRole("img", { name: A.fileName })).toHaveAttribute(
      "src",
      urlOf(ID.a),
    );
    expect(
      within(dialog).getByRole("button", { name: new RegExp(L.common.viewer.prev) }),
    ).toBeDisabled();

    await user.click(
      within(dialog).getByRole("button", { name: new RegExp(L.common.viewer.next) }),
    );
    expect(await within(dialog).findByRole("img", { name: B.fileName })).toBeInTheDocument();
    expect(within(dialog).getByText(L.common.viewer.counter(2, 2))).toBeInTheDocument();
    expect(
      within(dialog).getByRole("button", { name: new RegExp(L.common.viewer.next) }),
    ).toBeDisabled();

    await user.keyboard("{ArrowLeft}");
    expect(await within(dialog).findByRole("img", { name: A.fileName })).toBeInTheDocument();
    await user.keyboard("{ArrowRight}");
    expect(await within(dialog).findByRole("img", { name: B.fileName })).toBeInTheDocument();

    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("nút Tải xuống trong hộp xem mở link tải của ảnh đang xem", async () => {
    const user = userEvent.setup();
    const opened: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      opened.push(this.href);
    });
    renderCard([A, B]);
    await user.click(await screen.findByRole("button", { name: L.common.viewImage(B.fileName) }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: L.common.download }));
    await waitFor(() => expect(opened).toEqual([urlOf(ID.b)]));
  });
});

describe("tải xuống lỗi từ hộp xem", () => {
  it("hiện câu tiếng Việt ngay trong hộp (role=alert), không đóng hộp", async () => {
    const user = userEvent.setup();
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    // Link ảnh xem được (ô nhỏ), riêng lần hỏi link tải thì lỗi: đếm số lần gọi
    let calls = 0;
    mockShippingApi(ACTORS.warehouseStaff, {
      get: {
        [BASE]: () => [A],
        [`${BASE}/${ID.a}/download-url`]: () => {
          calls += 1;
          if (calls > 1) throw new Error("boom");
          return { url: urlOf(ID.a), expiresAt: FAR_FUTURE };
        },
      },
    });
    renderShippingScreen(<AttachedFilesCard kind="pod" ownerId={SHIPMENT} canUpload={false} />);
    await user.click(await screen.findByRole("button", { name: L.common.viewImage(A.fileName) }));
    const dialog = await screen.findByRole("dialog");
    await within(dialog).findByRole("img", { name: A.fileName });
    await user.click(within(dialog).getByRole("button", { name: L.common.download }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(L.common.error.openFailed);
    expect(click).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});

describe("xem trước ảnh khi chọn file", () => {
  const create = vi.fn((file: File) => `blob:${file.name}`);
  const revoke = vi.fn();
  beforeEach(() => {
    create.mockClear();
    revoke.mockClear();
    URL.createObjectURL = create as unknown as typeof URL.createObjectURL;
    URL.revokeObjectURL = revoke;
  });

  const png = (name = "anh.png") => new File(["x"], name, { type: "image/png" });

  it("ảnh vừa chọn hiện ô xem trước; Bỏ ảnh thu hồi link; PDF không có ô", async () => {
    const user = userEvent.setup();
    const onFile = vi.fn();
    render(<UploadBox kind="pod" busy={false} onFile={onFile} />);
    const input = document.querySelector<HTMLInputElement>(
      "input[type='file']",
    ) as HTMLInputElement;
    await user.upload(input, new File(["x"], "bb.pdf", { type: "application/pdf" }));
    expect(onFile).toHaveBeenCalledTimes(1);
    expect(create).not.toHaveBeenCalled();

    await user.upload(input, png());
    expect(await screen.findByText(L.common.preview.picked("anh.png"))).toBeInTheDocument();
    expect(document.querySelector("img")).toHaveAttribute("src", "blob:anh.png");
    await user.click(screen.getByRole("button", { name: L.common.preview.remove }));
    expect(revoke).toHaveBeenCalledWith("blob:anh.png");
    expect(document.querySelector("img")).toBeNull();
  });

  it("đóng màn (unmount) thu hồi link; tải xong (busy true → false) bỏ ô xem trước", async () => {
    const user = userEvent.setup();
    const { rerender, unmount } = render(<UploadBox kind="pod" busy={false} onFile={vi.fn()} />);
    const input = document.querySelector<HTMLInputElement>(
      "input[type='file']",
    ) as HTMLInputElement;
    await user.upload(input, png());
    await screen.findByText(L.common.preview.picked("anh.png"));
    rerender(<UploadBox kind="pod" busy onFile={vi.fn()} />);
    expect(screen.getByText(L.common.preview.picked("anh.png"))).toBeInTheDocument();
    rerender(<UploadBox kind="pod" busy={false} onFile={vi.fn()} />);
    await waitFor(() => expect(screen.queryByText(L.common.preview.picked("anh.png"))).toBeNull());
    expect(revoke).toHaveBeenCalledWith("blob:anh.png");

    await user.upload(input, png("hai.png"));
    await screen.findByText(L.common.preview.picked("hai.png"));
    unmount();
    expect(revoke).toHaveBeenCalledWith("blob:hai.png");
  });

  it("ô bằng chứng giao hàng: dòng ảnh có ô nhỏ, dòng PDF không; xoá dòng thu hồi link", async () => {
    const item = (key: string, file: File) => ({
      key,
      fileName: file.name,
      file,
      percent: 100,
      uploadId: `u-${key}`,
      error: null,
    });
    const evidence = (items: OutcomeEvidence["items"]) =>
      ({ items, full: false, add: vi.fn(), remove: vi.fn() }) as unknown as OutcomeEvidence;
    const pdf = new File(["x"], "ky-nhan.pdf", { type: "application/pdf" });
    const image = png("chup.png");
    const both = [item("1", pdf), item("2", image)];
    const { rerender } = render(<OutcomeEvidenceField evidence={evidence(both)} />);
    await waitFor(() => expect(document.querySelectorAll("li img")).toHaveLength(1));
    expect(create).toHaveBeenCalledTimes(1);
    rerender(<OutcomeEvidenceField evidence={evidence([both[0]!])} />);
    expect(revoke).toHaveBeenCalledWith("blob:chup.png");
    expect(document.querySelectorAll("li img")).toHaveLength(0);
  });
});
