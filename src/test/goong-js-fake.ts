/**
 * `@goongmaps/goong-js` giả cho test (jsdom không có WebGL). Dùng:
 *   vi.mock("@goongmaps/goong-js", () => import("@/test/goong-js-fake"));
 *   vi.mock("@goongmaps/goong-js/dist/goong-js.css", () => ({}));
 * Ghi lại bản đồ / ghim đã tạo; `drag` / `click` giả lập người dùng.
 */

interface LngLat {
  lng: number;
  lat: number;
}
type Center = [number, number] | LngLat;
const toLngLat = (c: Center): LngLat => (Array.isArray(c) ? { lng: c[0], lat: c[1] } : c);

export class FakeMap {
  readonly options: { center: Center; zoom: number; style: string };
  readonly flights: LngLat[] = [];
  removed = false;
  private clickListener: ((event: { lngLat: LngLat }) => void) | null = null;
  constructor(options: { center: Center; zoom: number; style: string }) {
    this.options = options;
    fake.maps.push(this);
  }
  on(_type: "click", listener: (event: { lngLat: LngLat }) => void) {
    this.clickListener = listener;
    return this;
  }
  flyTo({ center }: { center: Center }) {
    this.flights.push(toLngLat(center));
    return this;
  }
  remove() {
    this.removed = true;
  }
  /** Người dùng bấm lên bản đồ. */
  click(lat: number, lng: number) {
    this.clickListener?.({ lngLat: { lat, lng } });
  }
}

export class FakeMarker {
  readonly draggable: boolean;
  position: LngLat = { lng: 0, lat: 0 };
  removed = false;
  private dragEnd: (() => void) | null = null;
  constructor(options?: { draggable?: boolean }) {
    this.draggable = options?.draggable ?? false;
    fake.markers.push(this);
  }
  setLngLat(c: Center) {
    this.position = toLngLat(c);
    return this;
  }
  getLngLat() {
    return this.position;
  }
  addTo() {
    return this;
  }
  on(_type: "dragend", listener: () => void) {
    this.dragEnd = listener;
    return this;
  }
  remove() {
    this.removed = true;
    return this;
  }
  /** Người dùng kéo ghim tới (lat, lng) rồi thả. */
  drag(lat: number, lng: number) {
    this.position = { lat, lng };
    this.dragEnd?.();
  }
}

export const fake = {
  maps: [] as FakeMap[],
  markers: [] as FakeMarker[],
  reset() {
    fake.maps.length = 0;
    fake.markers.length = 0;
  },
};

const goongjs = { accessToken: "", Map: FakeMap, Marker: FakeMarker };
export default goongjs;
