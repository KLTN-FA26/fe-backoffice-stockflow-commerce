import type { LibraryDrawingData } from "@/features/design-library/types";

/**
 * Vẽ một mẫu từ các nét BE đã đọc: chỉ `<path>` với `d` và màu, không nhúng file SVG gốc nên không có gì của file chạy
 * trong trang. `repeat` lặp ô nền thành lưới `repeat` × `repeat`: vẽ dư một ô quanh lưới vì nét được phép vượt mép ô,
 * phần vượt đó lấp mối nối của ô bên cạnh (BR-27).
 */
export function LibraryDrawing({
  drawing: { width, height, shapes, colours },
  repeat,
  label,
  className,
}: {
  drawing: Pick<LibraryDrawingData, "width" | "height" | "shapes" | "colours">;
  repeat?: number;
  label: string;
  className?: string;
}) {
  const span = repeat ?? 1;
  const offsets = repeat ? Array.from({ length: repeat + 2 }, (_, i) => i - 1) : [0];
  return (
    <svg
      viewBox={`0 0 ${width * span} ${height * span}`}
      role="img"
      aria-label={label}
      className={className}
    >
      {offsets.flatMap((row) =>
        offsets.map((column) => (
          <g key={`${row}:${column}`} transform={`translate(${column * width} ${row * height})`}>
            {shapes.map((shape, index) => (
              <path key={index} d={shape.d} fillRule={shape.rule} fill={colours[shape.slot]} />
            ))}
          </g>
        )),
      )}
    </svg>
  );
}

/** Các ô màu của mẫu, theo thứ tự trong file. */
export function LibraryColours({ colours }: { colours: readonly string[] }) {
  return (
    <span className="flex flex-wrap items-center gap-1">
      {colours.map((colour) => (
        <span
          key={colour}
          role="img"
          aria-label={colour}
          title={colour}
          className="border-border-strong size-4 rounded-full border"
          style={{ backgroundColor: colour }}
        />
      ))}
    </span>
  );
}
