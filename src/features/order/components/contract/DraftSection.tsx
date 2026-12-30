import { SectionProgress } from "@/components/shared/SectionProgress";

import { draftSectionId } from "../../contract-draft";

import { ContractPart } from "./ContractPart";
import { SuggestedMark } from "./SuggestedMark";

import type { ReactNode } from "react";
import type { ContractDraftSection } from "../../contract-draft";

/** What the title bar of a part says about its fields as they stand. */
export interface DraftSectionState {
  /** Still the values filled in when the contract was drawn up, touched by nobody: "Gợi ý". */
  suggested?: boolean;
  /** How many reasons of "Còn thiếu để gửi" point here; `null` = not known (the BE has not answered). */
  missing?: number | null;
}

/**
 * One part of the contract being written. Only what is still missing is flagged: a complete part says nothing. Its id is
 * where a reason of "Còn thiếu để gửi" scrolls to when it points at the part and not at one field.
 */
export function DraftSection({
  section,
  title,
  suggested = false,
  missing = null,
  mark,
  actions,
  children,
}: DraftSectionState & {
  section: ContractDraftSection;
  title: string;
  /** One more tag beside the title ("Khác chuẩn"). */
  mark?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <ContractPart
      id={draftSectionId(section)}
      title={title}
      marks={
        <>
          {suggested && <SuggestedMark />}
          {!!missing && <SectionProgress missing={missing} />}
          {mark}
        </>
      }
      actions={actions}
    >
      {children}
    </ContractPart>
  );
}
