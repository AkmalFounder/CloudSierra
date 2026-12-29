import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { hash, verify } from "@/lib/password";
import { randomBytes, randomInt } from "node:crypto";
import { z } from "zod";
import { plans, systems, conflicts } from "@/lib/catalog";
export const runtime = "nodejs";
const port = z.number().int().min(1).max(65535);
const fail = (message: string, status = 400) =>
  NextResponse.json({ error: message }, { status });
const attempts = new Map<string, { count: number; until: number }>();
async function handler(req: NextRequest) {
  try {
    const path = req.nextUrl.pathname.slice(5).split("/");
    if (
      ![
        "auth",
        "logout",
        "vps",
        "port-forwarding",
        "domains",
        "billing",
      ].includes(path[0]) ||
      path.length !== 1
    )
      return fail("Endpoint tidak ditemukan", 404);
    const origin = req.headers.get("origin");
    if (
      req.method !== "GET" &&
      (!origin || new URL(origin).host !== req.headers.get("host"))
    )
      return fail("Origin tidak diizinkan", 403);
    const body = req.method === "GET" ? {} : await req.json().catch(() => ({}));
    if (path[0] === "auth" && req.method === "POST") {
      const input = z
        .object({
          email: z.string().email().max(200),
          password: z.string().min(1).max(200),
        })
        .parse(body);
      for (const [key, value] of attempts)
        if (value.until < Date.now()) attempts.delete(key);
      const recent = attempts.get(input.email);
      if (recent && recent.count >= 10)
        return fail("Terlalu banyak percobaan. Coba lagi dalam 15 menit.", 429);
      const user = await db.user.findUnique({ where: { email: input.email } });
      if (!user || !verify(input.password, user.password)) {
        attempts.set(input.email, {
          count: (recent?.count || 0) + 1,
          until: recent?.until || Date.now() + 900000,
        });
        return fail("Email atau password salah", 401);
      }
      attempts.delete(input.email);
      const token = randomBytes(32).toString("hex");
      await db.session.create({
        data: {
          token,
          userId: user.id,
          expires: new Date(Date.now() + 86400000),
        },
      });
      const res = NextResponse.json({ ok: true });
      res.cookies.set("session", token, {
        httpOnly: true,
        sameSite: "lax",
        secure: new URL(origin!).protocol === "https:",
        path: "/",
        maxAge: 86400,
      });
      return res;
    }
    const token = req.cookies.get("session")?.value;
    const session = token
      ? await db.session.findUnique({
          where: { token },
          include: { user: true },
        })
      : null;
    if (!session || session.expires < new Date())
      return fail("Silakan login", 401);
    const userId = session.userId;
    if (path[0] === "logout" && req.method === "POST") {
      await db.session.delete({ where: { token: session.token } });
      const res = NextResponse.json({ ok: true });
      res.cookies.delete("session");
      return res;
    }
    if (
      req.method === "GET" &&
      ["vps", "billing", "port-forwarding", "domains"].includes(path[0])
    ) {
      await db.vps.updateMany({
        where: { userId, status: "Deploying", readyAt: { lte: new Date() } },
        data: { status: "Running", readyAt: null },
      });
      const user = await db.user.findUniqueOrThrow({
        where: { id: userId },
        select: { email: true, balance: true },
      });
      const vps = await db.vps.findMany({
        where: { userId },
        include: { rules: true, domains: true },
        orderBy: { hostname: "asc" },
      });
      const invoices = await db.invoice.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
      });
      return NextResponse.json(
        { user, vps: vps.map(({ rootPassword, ...safe }) => safe), invoices },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    if (path[0] === "billing" && req.method === "POST") {
      const { amount, method } = z
        .object({
          amount: z.number().int().min(10000).max(10000000),
          method: z.enum(["QRIS", "Virtual Account"]),
        })
        .parse(body);
      await db.$transaction([
        db.user.update({
          where: { id: userId },
          data: { balance: { increment: amount } },
        }),
        db.invoice.create({
          data: { userId, amount, description: `Top-up ${method} (simulasi)` },
        }),
      ]);
      return NextResponse.json({ ok: true });
    }
    if (path[0] === "vps" && req.method === "POST") {
      const input = z
        .object({
          hostname: z.string().regex(/^[a-z0-9][a-z0-9-]{2,40}$/),
          plan: z.string(),
          os: z.enum(systems),
          cycle: z.enum(["monthly", "yearly"]),
        })
        .parse(body);
      const plan = plans.find((p) => p.name === input.plan);
      if (!plan) return fail("Paket tidak valid");
      const price = plan.price * (input.cycle === "yearly" ? 10 : 1);
      const created = await db.$transaction(async (tx) => {
        const debit = await tx.user.updateMany({
          where: { id: userId, balance: { gte: price } },
          data: { balance: { decrement: price } },
        });
        if (!debit.count) throw new Error("Saldo tidak cukup");
        const vps = await tx.vps.create({
          data: {
            userId,
            hostname: input.hostname,
            plan: plan.name,
            cpu: plan.cpu,
            ram: plan.ram,
            disk: plan.disk,
            os: input.os,
            privateIp: `10.11.${randomInt(1, 255)}.${randomInt(1, 255)}`,
            status: "Deploying",
            readyAt: new Date(Date.now() + 4000),
            expires: new Date(
              Date.now() + (input.cycle === "yearly" ? 365 : 30) * 86400000,
            ),
          },
        });
        await tx.invoice.create({
          data: {
            userId,
            amount: -price,
            description: `Deploy ${input.hostname} (simulasi)`,
          },
        });
        return vps;
      });
      return NextResponse.json({ id: created.id });
    }
    if (!["vps", "port-forwarding", "domains"].includes(path[0]))
      return fail("Metode tidak didukung", 405);
    const vpsId = z.string().min(1).parse(body.vpsId);
    const vps = await db.vps.findFirst({ where: { id: vpsId, userId } });
    if (!vps) return fail("Instance tidak ditemukan", 404);
    if (path[0] === "vps" && req.method === "PATCH") {
      const action = z
        .enum(["start", "stop", "restart", "reinstall"])
        .parse(body.action);
      const data =
        action === "reinstall"
          ? {
              os: z.enum(systems).parse(body.os),
              rootPassword: hash(
                z.string().min(12).max(200).parse(body.password),
              ),
              status: "Deploying",
              readyAt: new Date(Date.now() + 4000),
            }
          : {
              status:
                action === "stop"
                  ? "Stopped"
                  : action === "restart"
                    ? "Deploying"
                    : "Running",
              readyAt:
                action === "restart" ? new Date(Date.now() + 4000) : null,
            };
      await db.vps.update({ where: { id: vpsId }, data });
      return NextResponse.json({ ok: true });
    }
    if (path[0] === "port-forwarding") {
      const id = body.id ? z.string().parse(body.id) : undefined;
      if (id && !(await db.rule.findFirst({ where: { id, vpsId } })))
        return fail("Rule tidak ditemukan", 404);
      if (req.method === "DELETE") {
        if (!id) return fail("ID wajib");
        await db.rule.delete({ where: { id } });
        return NextResponse.json({ ok: true });
      }
      if (req.method === "PATCH" && !id) return fail("ID wajib");
      const rule = z
        .object({
          label: z.string().min(1).max(60),
          external: port.min(1024),
          internal: port,
          protocol: z.enum(["TCP", "UDP", "TCP/UDP"]),
        })
        .parse(body);
      await db.$transaction(async (tx) => {
        // Serialize NAT writers across instances sharing the same public IP.
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${vps.publicIp}))`;
        const others = await tx.rule.findMany({
          where: {
            external: rule.external,
            vps: { publicIp: vps.publicIp },
            ...(id ? { id: { not: id } } : {}),
          },
        });
        if (others.some((r) => conflicts(r.protocol, rule.protocol)))
          throw new Error("Port publik dan protokol sudah digunakan");
        if (id) await tx.rule.update({ where: { id }, data: rule });
        else await tx.rule.create({ data: { ...rule, vpsId } });
      });
      return NextResponse.json({ ok: true });
    }
    if (path[0] === "domains") {
      if (req.method === "DELETE") {
        await db.domain.deleteMany({
          where: { id: z.string().parse(body.id), vpsId },
        });
        return NextResponse.json({ ok: true });
      }
      if (req.method !== "POST") return fail("Metode tidak didukung", 405);
      const input = z
        .object({
          hostname: z
            .string()
            .max(253)
            .toLowerCase()
            .regex(/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/),
          port,
        })
        .parse(body);
      await db.domain.create({ data: { ...input, vpsId } });
      return NextResponse.json({ ok: true });
    }
    return fail("Metode tidak didukung", 405);
  } catch (e) {
    if (e instanceof z.ZodError) return fail(e.issues[0].message);
    const message = e instanceof Error ? e.message : "";
    return fail(
      message === "Saldo tidak cukup" ||
        message === "Port publik dan protokol sudah digunakan"
        ? message
        : "Permintaan gagal. Periksa input atau domain duplikat.",
    );
  }
}
export { handler as GET, handler as POST, handler as PATCH, handler as DELETE };
