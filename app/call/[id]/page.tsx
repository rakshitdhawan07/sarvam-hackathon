import Link from "next/link";
import { notFound } from "next/navigation";
import { getPage } from "@/lib/callbacks";
import { callTime } from "@/lib/format";
import { currentReader, isId } from "@/lib/reader";
import { laterPlace } from "@/lib/titles";
import Scene from "../../scene";
import AnswerScreen from "./answer-screen";

export default async function CallPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const reader = await currentReader();
  const page = reader && isId(id) ? await getPage(reader, id) : null;
  if (!page) notFound();
  // Opened early: it can't be answered yet, so it shouldn't ring.
  if (!page.callback && page.dueAt > new Date()) {
    return (
      <main>
        <Scene className="done">
          <section className="done-card">
            <h1>Not yet</h1>
            <p>{page.book} calls you on {callTime(page.dueAt)}. Until then, don&apos;t look back at the page.</p>
            <Link className="button primary" href="/">Read another page</Link>
          </section>
        </Scene>
      </main>
    );
  }
  return (
    <main>
      <AnswerScreen
        id={page.id}
        page={{ book: page.book, where: laterPlace(page.where), ideas: page.ideas }}
        first={page.first ?? []}
        done={page.callback}
        preview={page.preview}
      />
    </main>
  );
}
