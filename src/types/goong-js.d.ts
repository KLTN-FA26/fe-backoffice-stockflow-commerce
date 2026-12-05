/** Phần nhỏ của `@goongmaps/goong-js` (fork mapbox-gl v1, không kèm type) mà `AddressMap` dùng. */
declare module "@goongmaps/goong-js" {
  export interface LngLat {
    lng: number;
    lat: number;
  }
  export type LngLatLike = [number, number] | LngLat;
  export interface MapMouseEvent {
    lngLat: LngLat;
  }
  export interface MapOptions {
    container: HTMLElement;
    style: string;
    center: LngLatLike;
    zoom: number;
  }
  export class Map {
    constructor(options: MapOptions);
    on(type: "click", listener: (event: MapMouseEvent) => void): this;
    on(type: "error", listener: (event: unknown) => void): this;
    flyTo(options: { center: LngLatLike; zoom?: number }): this;
    remove(): void;
  }
  export class Marker {
    constructor(options?: { draggable?: boolean });
    setLngLat(lngLat: LngLatLike): this;
    getLngLat(): LngLat;
    addTo(map: Map): this;
    on(type: "dragend", listener: () => void): this;
    remove(): this;
  }
  const goongjs: {
    accessToken: string;
    Map: typeof Map;
    Marker: typeof Marker;
  };
  export default goongjs;
}

declare module "@goongmaps/goong-js/dist/goong-js.css";
