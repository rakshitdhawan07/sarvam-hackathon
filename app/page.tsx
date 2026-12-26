import Link from "next/link";
import { listPages, type SavedPage } from "@/lib/callbacks";
import { callTime } from "@/lib/format";
import { currentReader } from "@/lib/reader";
import CallScreen from "./call-screen";
import { PhoneIcon } from "./icons";

async function waitingPages(): Promise<SavedPage[]> {
  const reader = await currentReader();
  if (!reader) return [];
  // Saved books are extra here. If storage is down, a new call should still work.
  const pages = await listPages(reader).catch((error) => (console.error(error), []));
  return pages.filter((page) => !page.callback);
}

export default async function Home() {
  const waiting = await waitingPages();
  const now = new Date();
  return (
    <main>
      <CallScreen
        waiting={waiting.length > 0 && (
          <ul className="waiting" aria-label="Your callbacks">
            {waiting.map((page) => (
              <li key={page.id}>
                {page.dueAt <= now ? (
                  <Link className="due" href={`/call/${page.id}`}><PhoneIcon /><span><b>{page.book}</b> is calling. Answer</span></Link>
                ) : (
                  <span><b>{page.book}</b> will call on {callTime(page.dueAt)}</span>
                )}
              </li>
            ))}
          </ul>
        )}
      />
    </main>
  );
}
