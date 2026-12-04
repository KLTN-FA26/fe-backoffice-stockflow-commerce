import { render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { useGoongMapKey } from "@/providers/goong-map-key";

import { GoongMapKey } from "./GoongMapKey";

const connection = vi.fn(() => Promise.resolve());
vi.mock("next/server", () => ({ connection: () => connection() }));

afterEach(() => vi.unstubAllEnvs());

function Probe() {
  const key = useGoongMapKey();
  return <p>{key === "" ? "no-key" : `key:${key}`}</p>;
}

it("đọc GOONG_MAPTILES_KEY lúc request rồi đưa xuống client", async () => {
  vi.stubEnv("GOONG_MAPTILES_KEY", " test-maptiles-key ");
  render(await GoongMapKey({ children: <Probe /> }));
  expect(connection).toHaveBeenCalled();
  expect(screen.getByText("key:test-maptiles-key")).toBeInTheDocument();
});

it("không có key → rỗng (không có bản đồ)", async () => {
  vi.stubEnv("GOONG_MAPTILES_KEY", "");
  render(await GoongMapKey({ children: <Probe /> }));
  expect(screen.getByText("no-key")).toBeInTheDocument();
});
