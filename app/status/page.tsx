import { InfoPage } from "@/components/info-page";
import { db } from "@/lib/db";
export const dynamic = "force-dynamic";
export default async function Status() {
  let connected = false;
  try {
    await db.$queryRaw`SELECT 1`;
    connected = true;
  } catch {}
  return (
    <InfoPage title="Status Layanan">
      <dl>
        <dt>Portal pelanggan</dt>
        <dd>Tersedia</dd>
        <dt>Koneksi PostgreSQL</dt>
        <dd>{connected ? "Terhubung" : "Terganggu"}</dd>
      </dl>
      <p>
        Diperiksa{" "}
        {new Date().toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} WIB.
      </p>
    </InfoPage>
  );
}
