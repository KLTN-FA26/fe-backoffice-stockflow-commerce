import { TextTemplatePage } from "@/features/design-library";

import { STUDIO_FONTS } from "../../fonts";

export default async function TextTemplateRoute({
  params,
}: PageProps<"/admin/design-library/texts/[id]">) {
  const { id } = await params;
  return <TextTemplatePage id={id} fonts={STUDIO_FONTS} />;
}
