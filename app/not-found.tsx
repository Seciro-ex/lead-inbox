import Link from "next/link";

export default function NotFound() {
  return (
    <main style={{ minHeight: "100dvh", display: "grid", placeContent: "center", textAlign: "center", padding: 24 }}>
      <h1>Šādas lapas nav</h1>
      <Link href="/">Uz pieteikuma formu</Link>
    </main>
  );
}
