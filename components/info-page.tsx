import Link from "next/link";
import { CloudSierraLogo } from "./logo";

export function InfoPage({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <main className="info-page">
      <CloudSierraLogo />
      <article className="card padded">
        <h1>{title}</h1>
        {children}
      </article>
      <Link className="back" href="/vps">
        ← Kembali ke konsol
      </Link>
    </main>
  );
}
