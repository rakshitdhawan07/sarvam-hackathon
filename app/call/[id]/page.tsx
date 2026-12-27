import { notFound } from "next/navigation";
import { getPage } from "@/lib/callbacks";
import { currentReader, isId } from "@/lib/reader";
import AnswerScreen from "./answer-screen";

export default async function CallPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const reader = await currentReader();
  const page = reader && isId(id) ? await getPage(reader, id) : null;
  if (!page) notFound();
  return (
    <main>
      <AnswerScreen
        id={page.id}
        page={{ book: page.book, where: page.where, ideas: page.ideas }}
        first={page.first ?? []}
        done={page.callback}
        preview={page.preview}
      />
    </main>
  );
}
