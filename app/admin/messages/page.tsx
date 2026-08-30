import { ThreadView } from "@/components/messages/thread-view";
import { messageLog, threads } from "@/lib/data";

// Same threads and copy as the student inbox — the admin console reuses the
// student messaging UI exactly. Swap in admin-specific threads when the
// messaging module is built against the real backend.
export default function AdminMessagesPage() {
  return <ThreadView threads={threads} initialLog={messageLog} contactLabel="verified student" />;
}
