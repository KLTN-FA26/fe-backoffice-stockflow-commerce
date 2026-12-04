import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ADDRESS_MAP, ADDRESS_MAP_LABELS } from "@/constants";

import * as goongLoader from "@/lib/goong-map";

import { AddressMap } from "./AddressMap";
import { fake } from "@/test/goong-js-fake";

vi.mock("@goongmaps/goong-js", () => import("@/test/goong-js-fake"));
vi.mock("@goongmaps/goong-js/dist/goong-js.css", () => ({}));

const KEY = "test-maptiles-key";

beforeEach(() => fake.reset());
afterEach(() => vi.restoreAllMocks());

describe("AddressMap", () => {
  it("tải thư viện lỗi → báo lỗi; thử lại khôi phục bản đồ với điểm mới nhất", async () => {
    vi.spyOn(goongLoader, "loadGoongJs").mockRejectedValueOnce(new Error("load failed"));
    const { rerender } = render(<AddressMap point={null} apiKey={KEY} />);
    expect(await screen.findByRole("alert")).toHaveTextContent(ADDRESS_MAP_LABELS.failed);
    rerender(<AddressMap point={{ latitude: 10.8, longitude: 106.7 }} apiKey={KEY} />);
    await userEvent.click(screen.getByRole("button", { name: ADDRESS_MAP_LABELS.retry }));
    await waitFor(() => expect(fake.markers).toHaveLength(1));
    expect(fake.maps[0]?.options.center).toEqual([106.7, 10.8]);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("khởi tạo lỗi → thử lại tạo được bản đồ", async () => {
    const goong = await goongLoader.loadGoongJs();
    vi.spyOn(goong, "Map").mockImplementationOnce(function () {
      throw new Error("WebGL failed");
    });
    render(<AddressMap point={null} apiKey={KEY} />);
    expect(await screen.findByRole("alert")).toHaveTextContent(ADDRESS_MAP_LABELS.failed);
    await userEvent.click(screen.getByRole("button", { name: ADDRESS_MAP_LABELS.retry }));
    await waitFor(() => expect(fake.maps).toHaveLength(1));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("không có key → không hiện bản đồ, không tải thư viện", async () => {
    render(<AddressMap point={null} onPin={vi.fn()} apiKey="" />);
    expect(screen.queryByRole("region", { name: ADDRESS_MAP_LABELS.region })).toBeNull();
    await Promise.resolve();
    expect(fake.maps).toHaveLength(0);
  });

  it("có key, chưa có điểm → bản đồ ở khung mặc định, chưa có ghim", async () => {
    render(<AddressMap point={null} onPin={vi.fn()} apiKey={KEY} />);
    expect(screen.getByRole("region", { name: ADDRESS_MAP_LABELS.region })).toBeInTheDocument();
    await waitFor(() => expect(fake.maps).toHaveLength(1));
    expect(fake.maps[0]?.options.center).toEqual(ADDRESS_MAP.defaultCenter);
    expect(fake.markers).toHaveLength(0);
  });

  it("đổi điểm (chọn gợi ý) → bay tới và đặt ghim kéo được", async () => {
    const { rerender } = render(<AddressMap point={null} onPin={vi.fn()} apiKey={KEY} />);
    await waitFor(() => expect(fake.maps).toHaveLength(1));
    rerender(
      <AddressMap point={{ latitude: 10.8, longitude: 106.7 }} onPin={vi.fn()} apiKey={KEY} />,
    );
    await waitFor(() => expect(fake.markers).toHaveLength(1));
    expect(fake.markers[0]?.draggable).toBe(true);
    expect(fake.markers[0]?.position).toEqual({ lat: 10.8, lng: 106.7 });
    expect(fake.maps[0]?.flights.at(-1)).toEqual({ lat: 10.8, lng: 106.7 });
  });

  it("kéo ghim → báo toạ độ mới, không bay lại khi điểm quay về", async () => {
    const onPin = vi.fn();
    const { rerender } = render(
      <AddressMap point={{ latitude: 10.8, longitude: 106.7 }} onPin={onPin} apiKey={KEY} />,
    );
    await waitFor(() => expect(fake.markers).toHaveLength(1));
    const flights = fake.maps[0]?.flights.length;
    fake.markers[0]?.drag(10.81, 106.72);
    expect(onPin).toHaveBeenCalledWith({ latitude: 10.81, longitude: 106.72 });
    rerender(
      <AddressMap point={{ latitude: 10.81, longitude: 106.72 }} onPin={onPin} apiKey={KEY} />,
    );
    expect(fake.maps[0]?.flights.length).toBe(flights);
  });

  it("bấm lên bản đồ khi chưa có ghim → đặt ghim tại đó", async () => {
    const onPin = vi.fn();
    render(<AddressMap point={null} onPin={onPin} apiKey={KEY} />);
    await waitFor(() => expect(fake.maps).toHaveLength(1));
    fake.maps[0]?.click(11, 107);
    expect(onPin).toHaveBeenCalledWith({ latitude: 11, longitude: 107 });
    expect(fake.markers[0]?.position).toEqual({ lat: 11, lng: 107 });
  });

  it("chỉ xem (không onPin) → ghim không kéo được", async () => {
    render(<AddressMap point={{ latitude: 10.8, longitude: 106.7 }} apiKey={KEY} />);
    await waitFor(() => expect(fake.markers).toHaveLength(1));
    expect(fake.markers[0]?.draggable).toBe(false);
  });

  it("bỏ điểm → gỡ ghim; unmount → huỷ bản đồ", async () => {
    const { rerender, unmount } = render(
      <AddressMap point={{ latitude: 10.8, longitude: 106.7 }} onPin={vi.fn()} apiKey={KEY} />,
    );
    await waitFor(() => expect(fake.markers).toHaveLength(1));
    rerender(<AddressMap point={null} onPin={vi.fn()} apiKey={KEY} />);
    expect(fake.markers[0]?.removed).toBe(true);
    unmount();
    expect(fake.maps[0]?.removed).toBe(true);
  });
});
