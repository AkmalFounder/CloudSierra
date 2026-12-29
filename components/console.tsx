"use client";
import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import {
  Server,
  Network,
  Wallet,
  Plus,
  ChevronRight,
  Bell,
  Menu,
  ArrowUpRight,
  Copy,
  Power,
  RotateCw,
  Trash2,
  Pencil,
  Globe,
  ShieldCheck,
  Activity,
  LogOut,
  X,
  Search,
  HardDrive,
  Cpu,
} from "lucide-react";
import { CloudSierraLogo } from "./logo";
import { invoiceDetails, ledgerLabel } from "@/lib/billing";
import { Badge, Field } from "./ui";
import { plans, systems, rupiah } from "@/lib/catalog";
import type { Data, VPS, Rule } from "@/lib/types";
export default function Console() {
  const pathname = usePathname(),
    router = useRouter();
  const [data, setData] = useState<Data | null>(null),
    [error, setError] = useState(""),
    [online, setOnline] = useState(false),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    [collapsed, setCollapsed] = useState(false),
    [tab, setTab] = useState("Overview"),
    [search, setSearch] = useState(""),
    [modal, setModal] = useState(""),
    [editing, setEditing] = useState<Rule | null>(null),
    [selected, setSelected] = useState(1),
    [cycle, setCycle] = useState("monthly");
  const isLogin = pathname === "/login";
  const current = data?.vps.find((v) => v.id === pathname.split("/")[2]);
  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/vps");
      if (res.status === 401) {
        router.replace("/login");
        return;
      }
      if (!res.ok) throw new Error("Gagal memuat data");
      setData(await res.json());
      setOnline(true);
    } catch (e) {
      setOnline(false);
      setError((e as Error).message);
    }
  }, [router]);
  useEffect(() => {
    if (!isLogin) {
      refresh();
      const id = setInterval(refresh, 10000);
      return () => clearInterval(id);
    }
  }, [isLogin, refresh]);
  useEffect(() => {
    setTab("Overview");
    if (window.innerWidth <= 760) setCollapsed(false);
  }, [pathname]);
  useEffect(() => {
    if (!modal) return;
    const active = document.activeElement as HTMLElement;
    const dialog = document.querySelector<HTMLDialogElement>("dialog");
    dialog?.showModal();
    return () => {
      dialog?.close();
      active?.focus();
    };
  }, [modal]);
  async function request(path: string, body: unknown, method = "POST") {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/" + path, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      return result;
    } catch (e) {
      setError((e as Error).message);
      return null;
    } finally {
      setBusy(false);
    }
  }
  async function mutate(path: string, body: unknown, method = "POST") {
    const result = await request(path, body, method);
    if (result) {
      setModal("");
      const action = (body as { action?: string }).action;
      setNotice(
        path === "billing"
          ? "Tagihan dibuat. Saldo diperbarui setelah pembayaran terverifikasi."
          : path === "port-forwarding"
            ? method === "DELETE"
              ? "Aturan port dihapus."
              : "Pemetaan port tersimpan."
            : path === "domains"
              ? "Konfigurasi domain diperbarui."
              : action
                ? `Permintaan ${action} tercatat untuk instance ini.`
                : "Instance terdaftar. Detail konfigurasi tersedia di halaman instance.",
      );
      await refresh();
    }
    return result;
  }
  async function power(v: VPS, action: string) {
    if (!confirm(`${action} ${v.hostname}?`)) return;
    await mutate("vps", { vpsId: v.id, action }, "PATCH");
  }
  function formData(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    return Object.fromEntries(new FormData(e.currentTarget));
  }
  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setNotice("Alamat disalin.");
    } catch {
      setError("Clipboard tidak tersedia. Salin alamat secara manual.");
    }
  };
  if (isLogin)
    return (
      <main className="login">
        <div className="login-art">
          <CloudSierraLogo />
          <div>
            <span className="eyebrow">INFRASTRUKTUR UNTUK IDE ANDA</span>
            <h1>
              Ruang untuk
              <br />
              tumbuh lebih tinggi.
            </h1>
            <p>
              Server, jaringan, dan kontrol penuh.
              <br />
              Satu console yang sederhana.
            </p>
            <div className="mountains" aria-hidden="true">
              △
            </div>
          </div>
          <small>CloudSierra · Jakarta, Indonesia</small>
        </div>
        <section className="login-form">
          <CloudSierraLogo />
          <h1>Selamat datang kembali</h1>
          <p>Masuk untuk mengelola infrastruktur Anda.</p>
          <form
            onSubmit={async (e) => {
              const values = formData(e);
              if (await request("auth", values)) router.push("/vps");
            }}
          >
            <Field label="Alamat email">
              <input
                name="email"
                type="email"
                required
                autoComplete="username"
                placeholder="nama@perusahaan.id"
              />
            </Field>
            <Field label="Password">
              <input
                name="password"
                type="password"
                required
                autoComplete="current-password"
              />
            </Field>
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
            <button disabled={busy} className="primary wide">
              {busy ? "Memproses…" : "Masuk ke Console"}{" "}
              <ArrowUpRight size={17} />
            </button>
          </form>
          <p className="muted">
            Gunakan email yang terdaftar pada akun CloudSierra Anda.
          </p>
        </section>
      </main>
    );
  if (!data)
    return (
      <main className="loading">
        <CloudSierraLogo />
        <p>{error || "Menyiapkan workspace Anda…"}</p>
      </main>
    );
  const totalRules = data.vps.reduce((sum, v) => sum + v.rules.length, 0),
    filtered = data.vps.filter((v) =>
      (v.hostname + v.publicIp).toLowerCase().includes(search.toLowerCase()),
    );
  return (
    <div className={"shell " + (collapsed ? "collapsed" : "")}>
      <aside>
        <button
          className="mobile-close icon"
          aria-label="Tutup navigasi"
          onClick={() => setCollapsed(false)}
        >
          <X size={20} />
        </button>
        <CloudSierraLogo compact={collapsed} />
        <div className="workspace">
          <span className="avatar">CS</span>
          {!collapsed && (
            <div>
              Personal workspace<small>CloudSierra Infrastructure</small>
            </div>
          )}
        </div>
        <small className="nav-label">WORKSPACE</small>
        <nav>
          <Link
            className={
              pathname.startsWith("/vps") || pathname === "/" ? "active" : ""
            }
            href="/vps"
          >
            <Server size={19} />
            <span>Virtual Private Server</span>
          </Link>
          <Link
            className={pathname === "/billing" ? "active" : ""}
            href="/billing"
          >
            <Wallet size={19} />
            <span>Billing & Credits</span>
          </Link>
        </nav>
        <div className="sidebar-bottom">
          <ShieldCheck size={24} />
          {!collapsed && (
            <>
              <b>Konsol pelanggan</b>
              <p>CloudSierra v2.0.0</p>
              <span
                role="status"
                className={"badge " + (online ? "green" : "red")}
              >
                <i />
                {online ? "API terhubung" : "Koneksi terputus"}
              </span>
            </>
          )}
        </div>
        <button
          className="logout"
          onClick={async () => {
            if (await request("logout", {})) {
              setData(null);
              router.push("/login");
            }
          }}
        >
          <LogOut size={18} />
          <span>Keluar</span>
        </button>
      </aside>
      <div className="body">
        <header>
          <button
            className="icon"
            aria-label="Toggle navigasi"
            onClick={() => setCollapsed(!collapsed)}
          >
            <Menu size={20} />
          </button>
          <div className="breadcrumb">
            Workspace <ChevronRight size={15} />{" "}
            <strong>
              {pathname === "/billing"
                ? "Billing & Credits"
                : "Virtual Private Server"}
            </strong>
          </div>
          <div className="header-right">
            <Link href="/billing" className="balance">
              <span>Saldo kredit</span>
              <b>{rupiah(data.user.balance)}</b>
            </Link>
            <button
              className="icon"
              aria-label="Notifikasi"
              onClick={() => setNotice("Tidak ada pemberitahuan baru.")}
            >
              <Bell size={19} />
            </button>
            <button
              className="avatar"
              aria-label="Profil akun"
              onClick={() => setNotice(data.user.email)}
            >
              CS
            </button>
          </div>
        </header>
        <main className="content">
          {error && (
            <div className="alert error" role="alert">
              {error}
              <button aria-label="Tutup error" onClick={() => setError("")}>
                <X size={16} />
              </button>
            </div>
          )}
          {notice && (
            <div className="alert" role="status">
              {notice}
              <button
                aria-label="Tutup notifikasi"
                onClick={() => setNotice("")}
              >
                <X size={16} />
              </button>
            </div>
          )}
          {pathname === "/vps/deploy" ? (
            <>
              <Link href="/vps" className="back">
                ← Semua instance
              </Link>
              <div className="page-title">
                <div>
                  <h1>Deploy instance baru</h1>
                  <p>Infrastruktur pilihan Anda, siap untuk ide berikutnya.</p>
                </div>
              </div>
              <form
                className="deploy-grid"
                onSubmit={async (e) => {
                  const values = formData(e);
                  const res = await mutate("vps", {
                    ...values,
                    plan: plans[selected].name,
                    cycle,
                  });
                  if (res) router.push("/vps/" + res.id);
                }}
              >
                <div>
                  <section className="card padded">
                    <h2>1. Pilih paket</h2>
                    <p>NVMe storage · Shared IPv4 NAT · Jaringan privat</p>
                    <div className="plans">
                      {plans.map((plan, index) => (
                        <button
                          type="button"
                          aria-pressed={selected === index}
                          className={
                            "plan " + (selected === index ? "selected" : "")
                          }
                          key={plan.name}
                          onClick={() => setSelected(index)}
                        >
                          <Server size={22} />
                          <h3>{plan.name}</h3>
                          <strong>
                            {rupiah(plan.price)}
                            <small>/bulan</small>
                          </strong>
                          <p>
                            {plan.cpu} vCPU · {plan.ram} GB RAM
                          </p>
                          <span>{plan.disk} GB NVMe</span>
                          {selected === index && (
                            <b className="selected-label">Terpilih ✓</b>
                          )}
                        </button>
                      ))}
                    </div>
                  </section>
                  <section className="card padded">
                    <h2>2. Konfigurasi server</h2>
                    <div className="form-grid">
                      <Field label="Hostname">
                        <input
                          name="hostname"
                          required
                          pattern="[a-z0-9][a-z0-9\-]{2,40}"
                          placeholder="sierra-production-01"
                        />
                      </Field>
                      <Field label="Lokasi datacenter">
                        <select>
                          <option>Jakarta — IDC 3D</option>
                        </select>
                      </Field>
                      <Field label="Sistem operasi">
                        <select name="os">
                          {systems.map((os) => (
                            <option key={os}>{os}</option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Siklus tagihan">
                        <select
                          value={cycle}
                          onChange={(e) => setCycle(e.target.value)}
                        >
                          <option value="monthly">Bulanan</option>
                          <option value="yearly">
                            Tahunan — bayar 10 bulan
                          </option>
                        </select>
                      </Field>
                    </div>
                  </section>
                </div>
                <section className="card summary padded">
                  <h2>Ringkasan pesanan</h2>
                  <div className="summary-icon">
                    <Server size={32} />
                  </div>
                  <h3>{plans[selected].name}</h3>
                  <p>Jakarta · NAT IPv4</p>
                  <dl>
                    <dt>CPU</dt>
                    <dd>{plans[selected].cpu} vCPU</dd>
                    <dt>Memori</dt>
                    <dd>{plans[selected].ram} GB</dd>
                    <dt>Storage</dt>
                    <dd>{plans[selected].disk} GB NVMe</dd>
                    <dt>Siklus</dt>
                    <dd>{cycle === "monthly" ? "Bulanan" : "Tahunan"}</dd>
                  </dl>
                  <hr />
                  <span>Total pembayaran</span>
                  <h1>
                    {rupiah(
                      plans[selected].price * (cycle === "yearly" ? 10 : 1),
                    )}
                  </h1>
                  <button disabled={busy} className="primary wide">
                    Deploy Instance <ArrowUpRight size={18} />
                  </button>
                  <p className="muted">
                    Biaya paket dipotong dari saldo saat pesanan dikonfirmasi.
                  </p>
                </section>
              </form>
            </>
          ) : pathname === "/billing" ? (
            <>
              <div className="page-title">
                <div>
                  <h1>Billing & Credits</h1>
                  <p>
                    Kelola kredit dan lihat seluruh transaksi workspace Anda.
                  </p>
                </div>
                <button className="primary" onClick={() => setModal("topup")}>
                  <Plus size={18} /> Top-Up Saldo
                </button>
              </div>
              <section className="credit-card">
                <div>
                  <span>Saldo kredit tersedia</span>
                  <h1>{rupiah(data.user.balance)}</h1>
                  <p>Saldo aktif siap digunakan</p>
                </div>
                <Wallet size={64} />
              </section>
              <section className="card">
                <div className="card-heading">
                  <h2>Riwayat transaksi</h2>
                  <span className="muted">Tagihan dan mutasi kredit akun</span>
                </div>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Invoice</th>
                        <th>Deskripsi</th>
                        <th>Tanggal</th>
                        <th>Jumlah</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.invoices.map((i) => {
                        const details = invoiceDetails(i);
                        return (
                          <tr key={i.id}>
                            <td className="mono">{details.reference}</td>
                            <td>
                              {ledgerLabel(i.description)}
                              {details.isRequest && (
                                <small>
                                  Kode {i.id.toUpperCase()} · Batas bayar{" "}
                                  {details.deadline.toLocaleString("id-ID")}
                                </small>
                              )}
                            </td>
                            <td>
                              {new Date(i.createdAt).toLocaleDateString(
                                "id-ID",
                              )}
                            </td>
                            <td className={i.amount > 0 ? "positive" : ""}>
                              {i.amount > 0 && !details.isRequest ? "+" : ""}
                              {rupiah(i.amount)}
                            </td>
                            <td>
                              <Badge value={details.status} />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          ) : current ? (
            <>
              <Link className="back" href="/vps">
                ← Semua instance
              </Link>
              <div className="page-title">
                <div className="instance-title">
                  <div className="server-icon">
                    <Server size={26} />
                  </div>
                  <div>
                    <h1>{current.hostname}</h1>
                    <p>
                      {current.plan} <span>·</span> Jakarta — IDC 3D{" "}
                      <span>·</span> {current.os}
                    </p>
                  </div>
                </div>
                <Badge value={current.status} />
              </div>
              <div className="tabs">
                {[
                  "Overview",
                  "Port Forwarding",
                  "Domain / Reverse Proxy",
                  "Reinstall OS",
                ].map((t) => (
                  <button
                    aria-pressed={tab === t}
                    className={tab === t ? "active" : ""}
                    key={t}
                    onClick={() => setTab(t)}
                  >
                    {t}
                  </button>
                ))}
              </div>
              {tab === "Overview" ? (
                <>
                  <div className="metrics">
                    {[
                      { label: "CPU", icon: Cpu },
                      { label: "RAM", icon: Activity },
                      { label: "Disk", icon: HardDrive },
                      { label: "Network", icon: Network },
                    ].map((m) => (
                      <section className="card metric" key={m.label}>
                        <div>
                          <span>{m.label}</span>
                          <m.icon size={18} />
                        </div>
                        <h2>—</h2>
                        <small>
                          Pemantauan metrik 24 jam terakhir · Menunggu telemetri
                        </small>
                      </section>
                    ))}
                  </div>
                  <div className="two-col">
                    <section className="card padded">
                      <h2>Informasi akses</h2>
                      <dl>
                        <dt>Public IPv4 (NAT)</dt>
                        <dd>{current.publicIp}</dd>
                        <dt>Private IPv4</dt>
                        <dd>{current.privateIp}</dd>
                        <dt>SSH port</dt>
                        <dd>
                          {current.rules.find((r) => r.internal === 22)
                            ?.external || "Belum dikonfigurasi"}
                        </dd>
                        <dt>Username</dt>
                        <dd>root</dd>
                        <dt>Masa aktif</dt>
                        <dd>
                          {new Date(current.expires).toLocaleDateString(
                            "id-ID",
                          )}
                        </dd>
                      </dl>
                      <div className="hint">
                        Tambahkan aturan NAT untuk memetakan port layanan Anda.
                      </div>
                    </section>
                    <section className="card padded">
                      <h2>Power control</h2>
                      <p>Kelola status instance Anda.</p>
                      <div className="actions">
                        {["start", "stop", "restart"].map((a) => (
                          <button
                            disabled={busy}
                            key={a}
                            onClick={() => power(current, a)}
                          >
                            {a === "restart" ? (
                              <RotateCw size={16} />
                            ) : (
                              <Power size={16} />
                            )}{" "}
                            {a}
                          </button>
                        ))}
                      </div>
                      <div className="hint">
                        Status instance mengikuti permintaan terakhir di konsol.
                      </div>
                    </section>
                  </div>
                </>
              ) : tab === "Port Forwarding" ? (
                <section className="card">
                  <div className="card-heading">
                    <div>
                      <h2>Aturan port forwarding</h2>
                      <p>
                        Hubungkan port publik ke layanan di jaringan privat.
                      </p>
                    </div>
                    <button
                      className="primary"
                      onClick={() => {
                        setEditing(null);
                        setModal("rule");
                      }}
                    >
                      <Plus size={17} /> Tambah Port
                    </button>
                  </div>
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>Layanan</th>
                          <th>Alamat publik</th>
                          <th>Tujuan internal</th>
                          <th>Protokol</th>
                          <th>Aksi</th>
                        </tr>
                      </thead>
                      <tbody>
                        {current.rules.map((r) => (
                          <tr key={r.id}>
                            <td>
                              <b>{r.label}</b>
                            </td>
                            <td className="mono">
                              {current.publicIp}:{r.external}{" "}
                              <button
                                aria-label="Salin alamat"
                                className="icon"
                                onClick={() =>
                                  copy(`${current.publicIp}:${r.external}`)
                                }
                              >
                                <Copy size={14} />
                              </button>
                            </td>
                            <td className="mono">
                              {current.privateIp}:{r.internal}
                            </td>
                            <td>
                              <span className="protocol">{r.protocol}</span>
                            </td>
                            <td>
                              <div className="actions">
                                <button
                                  className="icon"
                                  aria-label="Edit port"
                                  onClick={() => {
                                    setEditing(r);
                                    setModal("rule");
                                  }}
                                >
                                  <Pencil size={16} />
                                </button>
                                <button
                                  className="icon danger"
                                  aria-label="Hapus port"
                                  onClick={() => {
                                    if (confirm("Hapus aturan ini?"))
                                      mutate(
                                        "port-forwarding",
                                        { vpsId: current.id, id: r.id },
                                        "DELETE",
                                      );
                                  }}
                                >
                                  <Trash2 size={16} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {!current.rules.length && (
                      <p className="empty">
                        Belum ada aturan. Tambahkan port pertama Anda.
                      </p>
                    )}
                  </div>
                  <div className="table-footer">
                    <ShieldCheck size={16} /> Port unik per IP publik dan
                    protokol · {current.rules.length} aturan
                  </div>
                </section>
              ) : tab === "Domain / Reverse Proxy" ? (
                <section className="card padded">
                  <h2>Domain forwarding</h2>
                  <p>
                    Arahkan DNS A domain ke {current.publicIp}. Status Auto-SSL
                    tersedia setelah verifikasi domain.
                  </p>
                  <form
                    className="inline-form"
                    onSubmit={async (e) => {
                      const form = e.currentTarget,
                        values = formData(e);
                      if (
                        await mutate("domains", {
                          ...values,
                          port: Number(values.port),
                          vpsId: current.id,
                        })
                      )
                        form.reset();
                    }}
                  >
                    <Field label="Domain">
                      <input
                        required
                        name="hostname"
                        placeholder="app.domainsaya.id"
                      />
                    </Field>
                    <Field label="Port internal">
                      <input
                        required
                        name="port"
                        type="number"
                        min="1"
                        max="65535"
                        defaultValue="80"
                      />
                    </Field>
                    <button disabled={busy} className="primary">
                      Tambah domain
                    </button>
                  </form>
                  {current.domains.map((d) => (
                    <div className="domain-row" key={d.id}>
                      <Globe size={20} />
                      <b>{d.hostname}</b>
                      <span>→ :{d.port}</span>
                      <Badge value={ledgerLabel(d.ssl)} />
                      <button
                        aria-label="Hapus domain"
                        onClick={() => {
                          if (confirm("Hapus domain?"))
                            mutate(
                              "domains",
                              { vpsId: current.id, id: d.id },
                              "DELETE",
                            );
                        }}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                </section>
              ) : (
                <section className="card padded">
                  <h2>Reinstall sistem operasi</h2>
                  <div className="hint warning">
                    Cadangkan data sebelum mengajukan instalasi ulang sistem
                    operasi.
                  </div>
                  <form
                    onSubmit={async (e) => {
                      const values = formData(e);
                      if (confirm("Konfirmasi reinstall instance?"))
                        await mutate(
                          "vps",
                          { ...values, vpsId: current.id, action: "reinstall" },
                          "PATCH",
                        );
                    }}
                  >
                    <div className="os-grid">
                      {systems.map((os, i) => (
                        <label className="os-option" key={os}>
                          <input
                            type="radio"
                            name="os"
                            value={os}
                            defaultChecked={i === 0}
                          />
                          <HardDrive size={24} />
                          {os}
                        </label>
                      ))}
                    </div>
                    <Field label="Password root baru (minimal 12 karakter)">
                      <input
                        type="password"
                        name="password"
                        minLength={12}
                        maxLength={200}
                        required
                        autoComplete="new-password"
                      />
                    </Field>
                    <button className="primary" disabled={busy}>
                      Reinstall OS & reset password
                    </button>
                  </form>
                </section>
              )}
            </>
          ) : pathname === "/vps" || pathname === "/" ? (
            <>
              <div className="page-title">
                <div>
                  <div className="eyebrow">CLOUD WORKSPACE</div>
                  <h1>Virtual Private Server</h1>
                  <p>Infrastruktur Anda, dalam kendali Anda.</p>
                </div>
                <Link href="/vps/deploy" className="primary">
                  <Plus size={18} /> Deploy VPS
                </Link>
              </div>
              <div className="metrics">
                {[
                  {
                    title: "VPS Aktif",
                    value: data.vps.filter((v) => v.status === "Running")
                      .length,
                    detail: `dari ${data.vps.length} instance`,
                    icon: Server,
                  },
                  {
                    title: "Port Forwarding",
                    value: totalRules,
                    detail: "Aturan NAT terkonfigurasi",
                    icon: Network,
                  },
                  {
                    title: "Bandwidth",
                    value: "—",
                    detail:
                      "Total trafik keluar/masuk bulan ini · Menunggu data",
                    icon: Activity,
                  },
                  {
                    title: "Saldo Kredit",
                    value: rupiah(data.user.balance),
                    detail: "Saldo aktif siap digunakan",
                    icon: Wallet,
                  },
                ].map((s) => (
                  <div className="card metric" key={s.title}>
                    <div>
                      <span>{s.title}</span>
                      <s.icon size={20} />
                    </div>
                    <h2>{s.value}</h2>
                    <small>{s.detail}</small>
                  </div>
                ))}
              </div>
              <section className="card">
                <div className="card-heading">
                  <div>
                    <h2>
                      Instance Anda{" "}
                      <span className="count">{filtered.length}</span>
                    </h2>
                    <p>Semua server dalam workspace ini.</p>
                  </div>
                  <div className="search">
                    <Search size={17} />
                    <input
                      aria-label="Cari instance"
                      placeholder="Cari hostname atau IP…"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                  </div>
                </div>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Instance / Lokasi</th>
                        <th>Status</th>
                        <th>IP address</th>
                        <th>Spesifikasi</th>
                        <th>Masa aktif</th>
                        <th>Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((v) => (
                        <tr key={v.id}>
                          <td>
                            <div className="instance-name">
                              <div className="server-icon">
                                <Server size={20} />
                              </div>
                              <div>
                                <b>{v.hostname}</b>
                                <small>Jakarta · IDC 3D</small>
                              </div>
                            </div>
                          </td>
                          <td>
                            <Badge value={v.status} />
                          </td>
                          <td className="mono">
                            {v.publicIp}
                            <small>Private: {v.privateIp}</small>
                          </td>
                          <td>
                            {v.cpu} vCPU · {v.ram} GB
                            <small>{v.disk} GB NVMe</small>
                          </td>
                          <td>
                            {new Date(v.expires).toLocaleDateString("id-ID")}
                            <small>{v.os}</small>
                          </td>
                          <td>
                            <Link href={"/vps/" + v.id} className="manage">
                              Manage VPS <ChevronRight size={15} />
                            </Link>
                            <div className="quick-actions">
                              {["start", "stop", "restart"].map((a) => (
                                <button
                                  disabled={busy}
                                  key={a}
                                  onClick={() => power(v, a)}
                                >
                                  {a}
                                </button>
                              ))}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {!filtered.length && (
                    <p className="empty">Tidak ada instance yang cocok.</p>
                  )}
                </div>
                <div className="table-footer">
                  <span className="live-dot" /> Status diperbarui setiap 10
                  detik
                </div>
              </section>
              <section className="network-banner">
                <div className="network-art">
                  <Network size={40} />
                </div>
                <div>
                  <h2>Satu IP publik. Banyak kemungkinan.</h2>
                  <p>
                    Gunakan port forwarding untuk menghubungkan SSH, website,
                    dan aplikasi Anda.
                  </p>
                </div>
                <Link
                  href={data.vps[0] ? "/vps/" + data.vps[0].id : "/vps/deploy"}
                >
                  Kelola jaringan <ArrowUpRight size={18} />
                </Link>
              </section>
            </>
          ) : (
            <section className="card padded">
              <h1>Instance tidak ditemukan</h1>
              <Link href="/vps">Kembali ke daftar VPS</Link>
            </section>
          )}
          <footer>
            <span>
              © 2026 CloudSierra Infrastructure. All rights reserved.
            </span>
            <div className="footer-links">
              <Link href="/status">Status Layanan</Link>
              <Link href="/docs/api">Dokumentasi API</Link>
              <Link href="/terms">Syarat &amp; Ketentuan</Link>
            </div>
          </footer>
        </main>
      </div>
      {modal && (
        <dialog
          className="modal"
          onCancel={() => setModal("")}
          onClick={(e) => {
            if (e.target === e.currentTarget) setModal("");
          }}
          aria-label={modal === "rule" ? "Aturan port" : "Top up saldo"}
        >
          <button
            className="close icon"
            aria-label="Tutup modal"
            onClick={() => setModal("")}
          >
            <X />
          </button>
          <h2>
            {modal === "rule"
              ? editing
                ? "Edit port forwarding"
                : "Tambah port forwarding"
              : "Top-Up Saldo"}
          </h2>
          <p>
            {modal === "rule"
              ? "Petakan port publik ke layanan internal VPS."
              : "Pilih metode untuk membuat tagihan yang berlaku selama 24 jam. Tunggu instruksi pembayaran resmi sebelum transfer."}
          </p>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <form
            key={editing?.id || modal}
            onSubmit={async (e) => {
              const values = formData(e);
              if (modal === "rule")
                await mutate(
                  "port-forwarding",
                  {
                    ...values,
                    external: Number(values.external),
                    internal: Number(values.internal),
                    id: editing?.id,
                    vpsId: current?.id,
                  },
                  editing ? "PATCH" : "POST",
                );
              else
                await mutate("billing", {
                  ...values,
                  amount: Number(values.amount),
                });
            }}
          >
            {modal === "rule" ? (
              <>
                <Field label="Nama layanan">
                  <input
                    autoFocus
                    name="label"
                    required
                    maxLength={60}
                    defaultValue={editing?.label}
                    placeholder="Web application"
                  />
                </Field>
                <div className="form-grid">
                  <Field label="Port eksternal (1024–65535)">
                    <input
                      name="external"
                      required
                      type="number"
                      min="1024"
                      max="65535"
                      defaultValue={editing?.external}
                    />
                  </Field>
                  <Field label="Port internal">
                    <input
                      name="internal"
                      required
                      type="number"
                      min="1"
                      max="65535"
                      defaultValue={editing?.internal || 80}
                    />
                  </Field>
                </div>
                <Field label="Protokol">
                  <select
                    name="protocol"
                    defaultValue={editing?.protocol || "TCP"}
                  >
                    <option>TCP</option>
                    <option>UDP</option>
                    <option>TCP/UDP</option>
                  </select>
                </Field>
                <div className="hint">
                  {current?.publicIp} → {current?.privateIp}
                </div>
              </>
            ) : (
              <>
                <Field label="Nominal (IDR)">
                  <input
                    autoFocus
                    type="number"
                    name="amount"
                    min="10000"
                    max="10000000"
                    step="1000"
                    defaultValue="100000"
                    required
                  />
                </Field>
                <Field label="Metode pembayaran">
                  <select name="method">
                    <option>QRIS</option>
                    {["BCA", "Mandiri", "BNI"].map((bank) => (
                      <option key={bank}>Virtual Account {bank}</option>
                    ))}
                  </select>
                </Field>
              </>
            )}
            <button className="primary wide" disabled={busy}>
              {busy
                ? "Menyimpan…"
                : modal === "rule"
                  ? "Simpan aturan"
                  : "Buat tagihan"}
            </button>
          </form>
        </dialog>
      )}
    </div>
  );
}
