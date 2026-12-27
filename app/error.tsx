"use client";

import { useEffect } from "react";
import Scene from "./scene";

export default function Failed({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <main>
      <Scene className="done">
        <section className="done-card">
          <h1>That didn&apos;t load</h1>
          <p role="alert">Something went wrong on our side. Your saved books are safe. Please try again in a minute.</p>
          <button className="button primary" onClick={retry}>Try again</button>
        </section>
      </Scene>
    </main>
  );
}
