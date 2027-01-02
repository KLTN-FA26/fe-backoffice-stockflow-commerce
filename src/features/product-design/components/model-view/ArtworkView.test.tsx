/** What stands in the 3D frame of a customer's design while its `.glb` is on the way (kltn-docs 12 §4.4 step 13). */
import { render, screen } from "@testing-library/react";
import { Group } from "three";
import { describe, expect, it, vi } from "vitest";

import { cup12oz } from "../../model3d/test-support/fixtures";
import { ArtworkView } from "./ArtworkView";

import type { MeasuredModel } from "../../model3d/model-types";
import type { StoredGlbLoader } from "../use-glb-tree";

/** The figures of the 12 oz cup: a template whose model has none (`gltf`) never comes this far. */
const { model } = cup12oz;
if (model.kind === "gltf") throw new Error("the 12 oz cup has its figures");
const CUP: MeasuredModel = model;
const WAITING = "Đang tải mô hình 3D…";

function open(loadModel: StoredGlbLoader) {
  render(
    <ArtworkView
      mode="model"
      artwork={{ source: cup12oz, pictures: new Map() }}
      model={CUP}
      modelUrl="https://files.example/cup.glb"
      picture={<p>Ảnh khách</p>}
      loadModel={loadModel}
    />,
  );
}

describe("ArtworkView while the 3D file loads", () => {
  it("says in words that the model is loading, until it is there", async () => {
    let arrive = (_root: Group) => {};
    open(() => new Promise((resolve) => (arrive = resolve)));
    expect(screen.getByText(WAITING)).toBeVisible();
    expect(screen.getByRole("status")).toHaveTextContent(WAITING);

    await vi.waitFor(() => {
      arrive(new Group());
      expect(screen.queryByText(WAITING)).toBeNull();
    });
  });

  it("a file that fails takes the words away and says so", async () => {
    open(() => Promise.reject(new Error("offline")));
    expect(await screen.findByText(/Không tải được model 3D/)).toBeVisible();
    expect(screen.queryByText(WAITING)).toBeNull();
    expect(screen.getByText("Ảnh khách")).toBeVisible();
  });
});
