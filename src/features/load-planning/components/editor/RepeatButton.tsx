"use client";

import { useCallback, useEffect, useRef } from "react";

import { LOAD_PLANNING_LIMITS } from "@/constants";
import { Button } from "@/components/ui/button";

import type { ComponentProps } from "react";

/**
 * Nút nhích: bấm là chạy một lần; GIỮ nút thì sau một nhịp ngắn lặp liên tục tới khi thả (62 cú bấm để băng qua xe 3,1 m là
 * quá nhiều). Bàn phím (Enter / Space) chạy một lần mỗi lần bấm. Không chứa nghiệp vụ.
 */
export function RepeatButton({
  onFire,
  ...props
}: { onFire: () => void } & Omit<ComponentProps<typeof Button>, "onClick" | "onPointerDown">) {
  const latest = useRef(onFire);
  useEffect(() => {
    latest.current = onFire;
  }, [onFire]);
  const timers = useRef<{ delay?: number; every?: number }>({});
  const stop = useCallback(() => {
    window.clearTimeout(timers.current.delay);
    window.clearInterval(timers.current.every);
    timers.current = {};
  }, []);
  useEffect(() => stop, [stop]);
  return (
    <Button
      type="button"
      {...props}
      onPointerDown={(event) => {
        if (event.button !== 0 || props.disabled) return;
        stop();
        latest.current();
        timers.current.delay = window.setTimeout(() => {
          timers.current.every = window.setInterval(
            () => latest.current(),
            LOAD_PLANNING_LIMITS.nudgeRepeatMs,
          );
        }, LOAD_PLANNING_LIMITS.nudgeRepeatDelayMs);
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onBlur={stop}
      // Chuột / chạm đã chạy ở pointerdown (detail ≥ 1); Enter / Space trên nút có tiêu điểm cho detail = 0
      onClick={(event) => {
        if (event.detail === 0) latest.current();
      }}
    />
  );
}
