import { useEffect, useState } from "react";

export default function App() {
  const [health, setHealth] = useState("loading...");

  useEffect(() => {
    fetch("/api/health")
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`Request failed: ${response.status}`);
        }

        setHealth(JSON.stringify(await response.json()));
      })
      .catch((error: unknown) => {
        setHealth(error instanceof Error ? error.message : String(error));
      });
  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center bg-neutral-950 p-6 font-mono text-neutral-100">
      <section className="w-full max-w-xl border border-neutral-700 p-6">
        <h1 className="text-2xl font-bold">seedr</h1>
        <p className="mt-4 text-neutral-400">{health}</p>
      </section>
    </main>
  );
}
