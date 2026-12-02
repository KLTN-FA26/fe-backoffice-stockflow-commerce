import { InternalRequestScreen } from "@/features/chat";

export default async function ChatInternalRequestPage({
  params,
}: PageProps<"/admin/chat/requests/[id]">) {
  const { id } = await params;
  return <InternalRequestScreen id={id} />;
}
