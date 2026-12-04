import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PRODUCTION_LABELS } from "@/constants";
import { FILE_PREVIEW_LABELS } from "@/constants/labels-file-preview";

import { mockProductionApi, renderProductionScreen } from "@/test/production-screen";

import { PRODUCTION_ACTORS, productionOrder } from "../__fixtures__/production-order";
import { sampleRound } from "../__fixtures__/sample-rounds";
import { SampleRoundItem } from "../components/sample/SampleRoundItem";

const S = PRODUCTION_LABELS.sample;
const id = productionOrder().id;
const round = sampleRound();
const photo = round.media[0];
const video = {
  ...photo,
  id: "video",
  fileName: "sample.mp4",
  contentType: "video/mp4",
  video: true,
};
const path = (mediaId: string) =>
  `/production-orders/${id}/sample-rounds/${round.id}/media/${mediaId}/view-url`;
afterEach(() => vi.restoreAllMocks());

describe("sample round media", () => {
  it("fetches signed image/video previews and navigates gallery", async () => {
    const user = userEvent.setup();
    const { get } = mockProductionApi(PRODUCTION_ACTORS.coordinator, {
      get: {
        [path(photo.id)]: () => ({
          url: "https://files.example/photo.jpg",
          expiresAt: "2026-12-01T00:00:00Z",
        }),
        [path(video.id)]: () => ({ url: "https://files.example/video.mp4" }),
      },
    });
    renderProductionScreen(
      <ul>
        <SampleRoundItem orderId={id} round={{ ...round, media: [photo, video] }} />
      </ul>,
    );
    expect(await screen.findByRole("img", { name: photo.fileName })).toHaveAttribute(
      "src",
      "https://files.example/photo.jpg",
    );
    expect(await screen.findByLabelText(video.fileName)).toHaveAttribute("controls");
    await user.click(screen.getByRole("button", { name: `${S.view} ${photo.fileName}` }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("img", { name: photo.fileName })).toBeVisible();
    await user.click(within(dialog).getByRole("button", { name: S.galleryNext }));
    expect(await within(dialog).findByLabelText(video.fileName)).toHaveAttribute(
      "src",
      "https://files.example/video.mp4",
    );
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(get).toHaveBeenCalledWith(path(photo.id));
  });
  it("failed signed-link request offers retry", async () => {
    let failed = true;
    mockProductionApi(PRODUCTION_ACTORS.coordinator, {
      get: {
        [path(photo.id)]: () => {
          if (failed) throw new Error("offline");
          return { url: "https://files.example/photo.jpg" };
        },
      },
    });
    renderProductionScreen(
      <ul>
        <SampleRoundItem orderId={id} round={round} />
      </ul>,
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(S.viewFailed);
    failed = false;
    await userEvent.click(screen.getByRole("button", { name: S.view }));
    expect(await screen.findByRole("img", { name: photo.fileName })).toBeVisible();
  });
  it("rejects unsafe link from the mocked API", async () => {
    mockProductionApi(PRODUCTION_ACTORS.coordinator, {
      get: { [path(photo.id)]: () => ({ url: "javascript:alert(1)" }) },
    });
    renderProductionScreen(
      <ul>
        <SampleRoundItem orderId={id} round={round} />
      </ul>,
    );
    expect(await screen.findByText(FILE_PREVIEW_LABELS.invalid)).toBeVisible();
    expect(screen.queryByRole("img")).toBeNull();
  });
});
