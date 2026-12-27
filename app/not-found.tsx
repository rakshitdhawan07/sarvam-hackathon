import Link from "next/link";
import Scene from "./scene";

export default function NotFound() {
  return (
    <main>
      <Scene className="done">
        <section className="done-card">
          <h1>This page isn&apos;t here</h1>
          <p>The link may be old or mistyped.</p>
          <Link className="button primary" href="/">Read a page</Link>
        </section>
      </Scene>
    </main>
  );
}
