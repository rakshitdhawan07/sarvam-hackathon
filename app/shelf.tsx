import Link from "next/link";
import { demo } from "@/lib/demo";
import { callTime } from "@/lib/format";
import type { ShelfBook, ShelfPage } from "@/lib/shelf";
import { isUntitled } from "@/lib/titles";
import Bars, { unaided } from "./bars";
import Book from "./book";
import { CameraIcon, PhoneIcon } from "./icons";

const count = (n: number, thing: string) => `${n} ${thing}${n === 1 ? "" : "s"}`;

function PageRow({ page }: { page: ShelfPage }) {
  const { first, callback } = page;
  const later = page.preview ? "A minute later" : "On the callback";
  const kept = (id: string) => callback?.some((m) => m.id === id && m.mark === "remembered");
  return (
    <li>
      <h4>{page.where}</h4>
      {first.length > 0 && <Bars label="Right after reading" marks={first} />}
      {callback && <Bars label={later} marks={callback} />}
      {first.length > 0 && (
        <p>
          Right after reading, you recalled {unaided(first)} of {first.length} ideas on your own.
          {callback && ` ${later}, ${unaided(callback)} of ${callback.length}.`}
        </p>
      )}
      {callback ? (
        <details>
          <summary>See the ideas</summary>
          <ul>
            {page.ideas.map(({ id, statement }) => (
              <li key={id} data-mark={kept(id) ? "remembered" : "not_mentioned"}>
                <strong className="mark">{kept(id) ? "Stayed with you" : "Worth another look"}</strong>
                <p>{statement}</p>
              </li>
            ))}
          </ul>
        </details>
      ) : page.ringing ? (
        <Link className="button primary small" href={`/call/${page.id}`}><PhoneIcon />Answer its call</Link>
      ) : (
        <p><b>Calls you on {callTime(page.dueAt)}.</b> Its ideas stay hidden until then.</p>
      )}
    </li>
  );
}

type Props = { books: ShelfBook[]; busy: boolean; onNextPage: (file: File, title: string) => void };

/** Every book the reader has talked to, and a way back into each one. */
export default function Shelf({ books, busy, onNextPage }: Props) {
  const pages = books.reduce((sum, book) => sum + book.pages.length, 0);
  return (
    <section className="shelf" id="shelf" aria-labelledby="shelf-title">
      <header>
        <h2 id="shelf-title">Your shelf</h2>
        <p>{count(pages, "page")} from {count(books.length, "book")}, kept for this browser only.</p>
      </header>
      <ul className="shelf-books">
        {books.map((book) => {
          const untitled = isUntitled(book.title);
          const title = untitled ? "Untitled book" : book.title;
          // Nobody has the built-in sample page's book open in front of them.
          const sample = book.pages.every((p) => p.where === demo.where);
          return (
            <li key={book.pages[0].id}>
              <Book title={title} mood="resting" />
              <div className="shelf-book">
                <h3>{title}</h3>
                {!sample && (
                  <label className="button small snap" data-busy={busy}>
                    <CameraIcon />Read the next page
                    <input
                      type="file"
                      accept="image/jpeg,image/png,application/pdf"
                      aria-label={`Read the next page of ${title}`}
                      disabled={busy}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (file) onNextPage(file, untitled ? "" : book.title);
                      }}
                    />
                  </label>
                )}
              </div>
              <ul className="shelf-pages">{book.pages.map((page) => <PageRow key={page.id} page={page} />)}</ul>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
