import { ChatConversationWithAssistant } from "@/components/backoffice/ChatConversationWithAssistant";

export default async function ChatConversationPage({ params }: PageProps<"/admin/chat/[id]">) {
  const { id } = await params;
  return <ChatConversationWithAssistant id={id} />;
}
