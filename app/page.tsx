import { listPages, type SavedPage } from "@/lib/callbacks";
import { currentReader } from "@/lib/reader";
import { shelve } from "@/lib/shelf";
import CallScreen from "./call-screen";

async function savedPages(): Promise<SavedPage[]> {
  const reader = await currentReader();
  if (!reader) return [];
  // Saved books are extra here. If storage is down, a new call should still work.
  return listPages(reader).catch((error) => (console.error(error), []));
}

export default async function Home() {
  return (
    <main>
      <CallScreen shelf={shelve(await savedPages(), new Date())} />
    </main>
  );
}
