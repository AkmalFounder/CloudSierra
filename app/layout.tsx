import "./globals.css";
export const metadata = {
  title: "CloudSierra — Cloud Console",
  description:
    "Kelola VPS NAT, port forwarding, dan kredit dalam satu console.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
