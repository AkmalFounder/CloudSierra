import { InfoPage } from "@/components/info-page";
export default function ApiDocs() {
  return (
    <InfoPage title="Dokumentasi API">
      <p>
        Endpoint konsol menggunakan sesi akun pelanggan. Kirim permintaan
        perubahan dari origin konsol dengan body JSON.
      </p>
      <dl>
        <dt>GET /api/vps</dt>
        <dd>Instance, aturan jaringan, saldo, dan riwayat akun</dd>
        <dt>POST /api/vps</dt>
        <dd>Daftarkan instance dengan hostname, plan, os, dan cycle</dd>
        <dt>POST /api/port-forwarding</dt>
        <dd>Simpan vpsId, label, external, internal, dan protocol</dd>
        <dt>POST /api/billing</dt>
        <dd>Buat tagihan kredit dengan amount dan method</dd>
      </dl>
    </InfoPage>
  );
}
