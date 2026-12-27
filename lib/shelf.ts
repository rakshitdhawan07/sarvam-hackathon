import type { SavedPage } from "./callbacks";
import { laterPlace, plainTitle } from "./titles";
import type { JudgedIdea } from "./types";

export type ShelfPage = {
  id: string;
  where: string;
  dueAt: string;
  ringing: boolean;
  preview: boolean;
  first: JudgedIdea[];
  callback: JudgedIdea[] | null;
  /** Only after the callback: reading them earlier would refresh the memory it tests. */
  ideas: { id: string; statement: string }[];
};
export type ShelfBook = { title: string; pages: ShelfPage[] };

/** Groups saved pages by book. Books that are ringing come first, then the order they arrived in. */
export function shelve(pages: SavedPage[], now: Date): ShelfBook[] {
  const books = new Map<string, ShelfBook>();
  for (const page of pages) {
    const key = plainTitle(page.book) || page.book;
    const book = books.get(key) ?? { title: page.book, pages: [] };
    books.set(key, book);
    book.pages.push({
      id: page.id,
      where: laterPlace(page.where),
      dueAt: page.dueAt.toISOString(),
      ringing: !page.callback && page.dueAt <= now,
      preview: page.preview,
      first: page.first ?? [],
      callback: page.callback,
      ideas: page.callback ? page.ideas.map(({ id, statement }) => ({ id, statement })) : [],
    });
  }
  const rings = (book: ShelfBook) => Number(book.pages.some((p) => p.ringing));
  return [...books.values()].sort((a, b) => rings(b) - rings(a));
}
