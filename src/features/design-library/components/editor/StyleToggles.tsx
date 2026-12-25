"use client";

import { cn } from "cn";
import { Bold, Italic } from "lucide-react";

import { TEXT_TEMPLATE_LABELS as T } from "@/constants";

import { Button } from "@/components/ui/button";

import type { DocPart } from "@/features/design-library/text/text-doc";
import type { TextFonts } from "@/features/design-library/text/fonts";

/** Nút đậm / nghiêng; phông không có mặt chữ đó thì khoá kèm lý do (BR-28). */
export function StyleToggles({
  part,
  font,
  onChange,
}: {
  part: DocPart;
  font: TextFonts[string] | undefined;
  onChange: (values: Partial<DocPart>) => void;
}) {
  const toggles = [
    { key: "bold", label: T.bold, icon: Bold, has: font?.bold, none: T.noBold },
    { key: "italic", label: T.italic, icon: Italic, has: font?.italic, none: T.noItalic },
  ] as const;
  return (
    <div className="flex gap-1.5">
      {toggles.map(({ key, label, icon: Icon, has, none }) => (
        <Button
          key={key}
          type="button"
          variant="outline"
          aria-label={has ? label : `${label}. ${none}`}
          title={has ? label : none}
          aria-pressed={part[key]}
          disabled={!has}
          onClick={() => onChange({ [key]: !part[key] })}
          className={cn(
            "border-border-default bg-bg-surface text-ink-secondary h-9 flex-1 rounded-(--field-radius)",
            part[key] && "border-brand text-ink-primary bg-bg-muted",
          )}
        >
          <Icon className="size-4" aria-hidden />
        </Button>
      ))}
    </div>
  );
}
