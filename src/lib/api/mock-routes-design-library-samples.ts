/** Mock routes — mẫu ghép của kho mẫu (BE `DesignLibrarySampleController`; docs 12 §4.13, BR-30). Giữ trạng thái trong phiên. */

import { SAMPLE_FAMILIES, SAMPLE_LAYOUT_ROLES, SAMPLE_LAYOUTS } from "@/constants";
import { textIncludes } from "@/lib/text-match";

import { registerMockRoute } from "./mock-adapter";
import { seedSampleDrawings, seedSamples } from "./mock-design-library-samples-seed";
import {
  bodyOf,
  fail,
  noContent,
  ok,
  optimisticLock,
  pageOf,
  pathParams,
  queryOf,
  text,
  validationFailed,
} from "./mock-route-utils";

import type { AxiosRequestConfig } from "axios";
import type { MockSample, MockSamplePiece } from "./mock-design-library-samples-seed";
import type { MockLibraryItem } from "./mock-design-library-seed";
import type { MockResponseShape } from "./mock-route-utils";

const SAMPLES = "/design-library-samples";
const now = () => new Date().toISOString();
const missing = () => fail(404, "DESIGN_LIBRARY_ITEM_NOT_FOUND", "Không tìm thấy mẫu.");
type SentPiece = MockSamplePiece & { itemId?: string };
type Fields = Partial<MockSample>;

/** Kho mẫu ghép trong phiên; hình chọn từ kho thì chép lại nét, đọc qua `itemOf`. */
export function createSampleStore(itemOf: (id: string) => MockLibraryItem | undefined) {
  let samples = seedSamples();
  let drawings = seedSampleDrawings();
  const find = (config: AxiosRequestConfig) =>
    samples.find((row) => row.id === pathParams(config).id);
  const PLACE = Object.fromEntries(
    SAMPLE_FAMILIES.map((family) => [`${family.toLowerCase()}Place`, family]),
  );
  const sortValue = (row: MockSample, key: string): string | number | undefined => {
    const family = PLACE[key];
    if (family) return row.placements[family];
    return String(row[key] ?? row.lastModifiedAt);
  };

  function list(config: AxiosRequestConfig): MockResponseShape {
    const q = queryOf(config);
    const [key = "", direction = "asc"] = (q.get("sort") || "lastModifiedAt,desc").split(",");
    const family = SAMPLE_FAMILIES.find((one) => one === q.get("family"));
    const rows = samples
      .filter((row) => !q.get("status") || row.status === q.get("status"))
      .filter((row) => !q.get("layout") || row.layout === q.get("layout"))
      .filter((row) => !family || row.placements[family] !== undefined)
      .filter((row) => textIncludes(row.name, q.get("q") ?? ""))
      .sort((a, b) => {
        const [one, other] = [sortValue(a, key), sortValue(b, key)];
        if (one === undefined || other === undefined) return one === other ? 0 : one ? -1 : 1;
        const order = String(one).localeCompare(String(other), "vi", { numeric: true });
        return direction === "desc" ? -order : order;
      });
    return ok(pageOf(rows, Number(q.get("page") ?? 0), Number(q.get("size") ?? 20)));
  }

  function kept({ itemId, ...piece }: SentPiece): MockSamplePiece {
    if (piece.text) return piece;
    const item = itemId ? itemOf(itemId) : undefined;
    const known = drawings.find((drawing) => drawing.key === (item?.key ?? piece.drawingKey));
    if (item && !known) {
      const { key, width, height, shapes } = item;
      drawings = [...drawings, { key, width, height, shapes }];
    }
    const { key, width, height } = item ?? known ?? { key: "", width: 1, height: 1 };
    return { ...piece, name: piece.name || (item?.name ?? ""), drawingKey: key, width, height };
  }

  /** Thân gửi lên thành các trường của mẫu, hoặc lỗi như BE (các luật màu thì màn soạn đã chặn). */
  function read(config: AxiosRequestConfig, self?: MockSample): Fields | MockResponseShape {
    const { version: _version, ...body } = bodyOf(config);
    const name = text(body.name);
    if (!name) return validationFailed("name", "Hãy nhập tên mẫu.");
    if (samples.some((row) => row !== self && row.name.toLowerCase() === name.toLowerCase())) {
      const message = `Tên "${name}" đã được dùng.`;
      return fail(409, "DESIGN_LIBRARY_NAME_TAKEN", message, [{ field: "name", message }]);
    }
    const layout = SAMPLE_LAYOUTS.find((one) => one === body.layout);
    if (!layout) return validationFailed("layout", "Hãy chọn kiểu bố cục.");
    const pieces = (Array.isArray(body.pieces) ? (body.pieces as SentPiece[]) : []).map(kept);
    const lacking = SAMPLE_LAYOUT_ROLES[layout].some(
      ({ role, min }) => pieces.filter((piece) => piece.role === role).length < min,
    );
    if (lacking) return validationFailed("pieces", "Mẫu còn thiếu hình.");
    return { ...body, name, layout, pieces };
  }

  const refused = (value: Fields | MockResponseShape): value is MockResponseShape =>
    "headers" in value;

  /** So `version`, đổi rồi tăng `version` — như khoá lạc quan của BE. */
  function change(
    config: AxiosRequestConfig,
    apply: (row: MockSample) => Fields | MockResponseShape,
  ): MockResponseShape {
    const row = find(config);
    if (!row) return missing();
    if (Number(bodyOf(config).version) !== row.version) return optimisticLock();
    const next = apply(row);
    if (refused(next)) return next;
    Object.assign(row, next, { version: row.version + 1, lastModifiedAt: now() });
    return ok(row);
  }

  return {
    reset: () => {
      samples = seedSamples();
      drawings = seedSampleDrawings();
    },
    register: () => {
      registerMockRoute("get", SAMPLES, list);
      registerMockRoute("post", SAMPLES, (config) => {
        const fields = read(config);
        if (refused(fields)) return fields;
        const row = {
          ...fields,
          id: crypto.randomUUID(),
          status: "INACTIVE",
          version: 0,
          lastModifiedAt: now(),
        } as MockSample;
        samples = [row, ...samples];
        return ok(row, 201);
      });
      registerMockRoute("get", `${SAMPLES}/drawings/:key`, (config) => {
        const drawing = drawings.find((one) => one.key === pathParams(config).key);
        return drawing ? ok(drawing) : missing();
      });
      registerMockRoute("get", `${SAMPLES}/:id`, (config) => {
        const row = find(config);
        return row ? ok(row) : missing();
      });
      registerMockRoute("put", `${SAMPLES}/:id`, (config) =>
        change(config, (row) => read(config, row)),
      );
      registerMockRoute("post", `${SAMPLES}/:id/activation`, (config) =>
        change(config, () => ({ status: "ACTIVE" })),
      );
      registerMockRoute("post", `${SAMPLES}/:id/deactivation`, (config) =>
        change(config, () => ({ status: "INACTIVE" })),
      );
      registerMockRoute("delete", `${SAMPLES}/:id`, (config) => {
        const row = find(config);
        if (!row) return missing();
        if (Number(queryOf(config).get("version")) !== row.version) return optimisticLock();
        samples = samples.filter((other) => other !== row);
        return noContent();
      });
    },
  };
}
