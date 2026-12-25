import Link from "next/link";
import { listPages, type SavedPage } from "@/lib/callbacks";
import { callTime } from "@/lib/format";
import { currentReader } from "@/lib/reader";
import CallScreen from "./call-screen";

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
      <h1>Kitaab Calling</h1>
      <p className="lead">Read the page. Put it away. Then tell the book what you remember.</p>
      {waiting.length > 0 && (
        <ul className="waiting" aria-label="Your callbacks">
          {waiting.map((page) => (
            <li key={page.id}>
              {page.dueAt <= now ? (
                <Link href={`/call/${page.id}`}>{page.book} is calling. Answer</Link>
              ) : (
                <>{page.book} will call on {callTime(page.dueAt)}</>
              )}
            </li>
          ))}
        </ul>
      )}
      <CallScreen />
    </main>
  );
}
