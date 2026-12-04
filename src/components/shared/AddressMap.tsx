"use client";

import { useEffect, useRef, useState } from "react";

import { ADDRESS_MAP, ADDRESS_MAP_LABELS as L } from "@/constants";

import { loadGoongJs } from "@/lib/goong-map";

import { Button } from "@/components/ui/button";

import type { GoongJs } from "@/lib/goong-map";
import type { Map as GoongMap, Marker } from "@goongmaps/goong-js";

export interface MapPoint {
  latitude: number;
  longitude: number;
}

interface AddressMapProps {
  /** Điểm đang giữ: đổi điểm (vd chọn gợi ý) thì bản đồ bay tới và đặt ghim. */
  point: MapPoint | null;
  /** Người dùng kéo ghim / bấm lên bản đồ. Không truyền = chỉ xem. */
  onPin?: (point: MapPoint) => void;
  label?: string;
  /** Key maptiles Goong (công khai, do server đưa xuống). Rỗng → không có bản đồ. */
  apiKey: string;
}

const lngLat = (p: MapPoint): [number, number] => [p.longitude, p.latitude];
const same = (a: MapPoint | null, b: MapPoint | null) =>
  a !== null && b !== null && a.latitude === b.latitude && a.longitude === b.longitude;

/** Ghim mới trên bản đồ; kéo được thì báo điểm sau mỗi lần thả. */
function addMarker(
  goong: GoongJs,
  map: GoongMap,
  p: MapPoint,
  onMove: ((p: MapPoint) => void) | null,
): Marker {
  const marker = new goong.Marker({ draggable: onMove !== null }).setLngLat(lngLat(p));
  if (onMove)
    marker.on("dragend", () => {
      const at = marker.getLngLat();
      onMove({ latitude: at.lat, longitude: at.lng });
    });
  return marker.addTo(map);
}

/**
 * Bản đồ Goong có một ghim (vô nghiệp vụ). Lỗi tải / khởi tạo cho phép thử lại.
 * Thư viện tải lười khi bản đồ mount, không vào bundle của màn khác.
 */
export function AddressMap({ point, onPin, label = L.region, apiKey }: AddressMapProps) {
  const key = apiKey.trim();
  const editable = onPin !== undefined;
  const container = useRef<HTMLDivElement>(null);
  const lib = useRef<GoongJs | null>(null);
  const map = useRef<GoongMap | null>(null);
  const marker = useRef<Marker | null>(null);
  /** Điểm người dùng vừa ghim — prop quay về đúng điểm này thì không bay lại. */
  const pinned = useRef<MapPoint | null>(null);
  const initial = useRef(point);
  const onPinRef = useRef(onPin);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    onPinRef.current = onPin;
    initial.current = point;
  });
  /** Chỉ gọi trong effect / handler (đọc ref). */
  const emitRef = useRef((p: MapPoint) => {
    pinned.current = p;
    onPinRef.current?.(p);
  });

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    const emit = emitRef.current;
    const dispose = () => {
      marker.current?.remove();
      map.current?.remove();
      marker.current = null;
      map.current = null;
      lib.current = null;
      pinned.current = null;
    };
    const fail = () => {
      if (cancelled) return;
      dispose();
      setReady(false);
      setFailed(true);
    };
    void loadGoongJs()
      .then((goong) => {
        const element = container.current;
        if (cancelled || !element) return;
        goong.accessToken = key;
        lib.current = goong;
        const start = initial.current;
        const created = new goong.Map({
          container: element,
          style: ADDRESS_MAP.style,
          center: start ? lngLat(start) : ADDRESS_MAP.defaultCenter,
          zoom: start ? ADDRESS_MAP.pointZoom : ADDRESS_MAP.defaultZoom,
        });
        map.current = created;
        created.on("error", fail);
        if (editable)
          created.on("click", (event) => {
            const p = { latitude: event.lngLat.lat, longitude: event.lngLat.lng };
            if (marker.current) marker.current.setLngLat(lngLat(p));
            else marker.current = addMarker(goong, created, p, emit);
            emit(p);
          });
        setReady(true);
      })
      .catch(fail);

    return () => {
      cancelled = true;
      dispose();
    };
  }, [key, editable, attempt]);

  const latitude = point?.latitude ?? null;
  const longitude = point?.longitude ?? null;
  useEffect(() => {
    const goong = lib.current;
    const current = map.current;
    if (!ready || !goong || !current) return;
    if (latitude === null || longitude === null) {
      marker.current?.remove();
      marker.current = null;
      pinned.current = null;
      return;
    }
    const p = { latitude, longitude };
    if (same(p, pinned.current) && marker.current) return;
    pinned.current = null;
    if (marker.current) marker.current.setLngLat(lngLat(p));
    else marker.current = addMarker(goong, current, p, editable ? emitRef.current : null);
    current.flyTo({ center: lngLat(p), zoom: ADDRESS_MAP.pointZoom });
  }, [ready, latitude, longitude, editable]);

  if (!key) return null;
  return (
    <div
      role="region"
      aria-label={label}
      className="border-border-default h-56 w-full overflow-hidden rounded-md border"
    >
      <div ref={container} className={failed ? "hidden" : "h-full w-full"} />
      {failed && (
        <div className="flex h-full flex-col items-center justify-center gap-2">
          <p role="alert" className="text-ink-secondary text-sm">
            {L.failed}
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setFailed(false);
              setAttempt((value) => value + 1);
            }}
          >
            {L.retry}
          </Button>
        </div>
      )}
    </div>
  );
}
