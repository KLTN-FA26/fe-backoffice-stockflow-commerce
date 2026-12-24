import { WORK_QUEUE_LABELS as L } from "@/constants/dashboard";

import { WorkCard } from "./WorkCard";
import { WorkRow } from "./WorkRow";

import type { WorkAreaModel } from "../../work-home";

/** Thẻ một phân hệ: việc của người xem trước, việc đang chờ người khác mờ ở cuối dưới dòng chú thích riêng. */
export function WorkAreaCard({
  model,
  className,
  idPrefix = "work-area",
}: {
  model: WorkAreaModel;
  className?: string;
  /** Hai lưới cùng trang (có việc / không có việc) có thể có cùng một phân hệ → id tiêu đề khác nhau. */
  idPrefix?: string;
}) {
  const { area, own, waiting } = model;
  const id = `${idPrefix}-${area.key}`;
  return (
    <WorkCard id={id} title={area.title} icon={area.icon} total={model.total} className={className}>
      {own.length > 0 && (
        <ul className="flex flex-col px-1 pt-1">
          {own.map((state) => (
            <WorkRow key={state.row.key} state={state} />
          ))}
        </ul>
      )}
      {waiting.length > 0 && (
        <>
          {own.length > 0 && (
            <div className="border-border-default mx-3 my-1 border-t border-dashed" aria-hidden />
          )}
          <p id={`${id}-waiting`} className="text-ink-tertiary px-3 pt-0.5 text-[0.6875rem]">
            {L.waitingCaption}
          </p>
          <ul aria-labelledby={`${id}-waiting`} className="flex flex-col px-1">
            {waiting.map((state) => (
              <WorkRow key={state.row.key} state={state} />
            ))}
          </ul>
        </>
      )}
    </WorkCard>
  );
}
