"use client";

import { useState } from "react";
import { Plus } from "lucide-react";

import { LIBRARY_SAMPLE_LABELS as S, SAMPLE_LAYOUT_ROLES, SAMPLE_ROLE_LABELS } from "@/constants";

import { coloursOfPiece } from "@/features/design-library/sample/sample-doc";

import { DetailPanel } from "@/components/shared/DetailPanel";
import { Button } from "@/components/ui/button";

import { PieceCard } from "./PieceCard";
import { PiecePicker } from "./PiecePicker";

import type { SampleRole } from "@/constants";
import type { DocPiece } from "@/features/design-library/sample/sample-doc";
import type { ComposerState } from "./useSampleComposer";

/** Đang chọn hình cho vai nào; `instead` = thay hình này, vắng = thêm. */
interface Picking {
  role: SampleRole;
  instead?: string;
}

/** Nền và hình của mẫu, chia theo vai mà kiểu bố cục đang chọn nhận (BR-30). */
export function SamplePieces({ composer }: { composer: ComposerState }) {
  const { doc, change, changePiece, removePiece, movePieceUp, placePieces } = composer;
  const [picking, setPicking] = useState<Picking | null>(null);
  const pick = (pieces: readonly DocPiece[]) => {
    if (picking) placePieces(picking.role, pieces, picking.instead);
    setPicking(null);
  };
  return (
    <DetailPanel title={S.pieces} description={S.piecesHint}>
      <div className="divide-y divide-(--table-line)">
        {SAMPLE_LAYOUT_ROLES[doc.layout].map(({ role, min, max }) => {
          const label = SAMPLE_ROLE_LABELS[role];
          const pieces = doc.pieces.filter((piece) => piece.role === role);
          return (
            <section key={role} aria-label={label} className="space-y-3 py-4 first:pt-0 last:pb-0">
              <h3 className="text-ink-primary text-sm font-medium">
                {label}{" "}
                {min === 0 && (
                  <span className="text-ink-secondary font-normal">({S.optional})</span>
                )}
              </h3>
              {pieces.length > 0 && (
                <ul className="divide-y divide-(--table-line)">
                  {pieces.map((piece, index) => (
                    <PieceCard
                      key={piece.id}
                      piece={piece}
                      colours={doc.colours}
                      onChange={(values) => changePiece(piece.id, values)}
                      onReplace={() => setPicking({ role, instead: piece.id })}
                      onRemove={() => removePiece(piece.id)}
                      onMoveUp={index > 0 ? () => movePieceUp(piece.id) : undefined}
                      onOwnColours={
                        piece.source.kind === "item"
                          ? () => change((now) => ({ colours: coloursOfPiece(now, piece) }))
                          : undefined
                      }
                    />
                  ))}
                </ul>
              )}
              {pieces.length < max && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setPicking({ role })}
                >
                  <Plus className="size-3.5" aria-hidden />
                  {pieces.length > 0 ? S.addMore : S.add(label)}
                </Button>
              )}
            </section>
          );
        })}
      </div>
      {picking && (
        <PiecePicker
          role={picking.role}
          colours={doc.colours}
          onPick={pick}
          onClose={() => setPicking(null)}
        />
      )}
    </DetailPanel>
  );
}
