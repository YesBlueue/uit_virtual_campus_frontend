import { ThreadView } from "@/components/messages/thread-view";
import { messageLog, threads } from "@/lib/data";

export default function MessagesPage() {
  return <ThreadView threads={threads} initialLog={messageLog} contactLabel="verified student" />;
}
