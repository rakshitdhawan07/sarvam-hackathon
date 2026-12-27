import Link from "next/link";
import Scene from "../../scene";

export default function CallNotFound() {
  return (
    <main>
      <Scene className="done">
        <section className="done-card">
          <h1>This call isn&apos;t here</h1>
          <p>Books only ring in the browser where you saved them. Try opening this link there.</p>
          <Link className="button primary" href="/">Read a page</Link>
        </section>
      </Scene>
    </main>
  );
}
