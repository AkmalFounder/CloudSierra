import { PrismaClient } from "@prisma/client";
import { hash } from "../lib/password";
const db = new PrismaClient();
async function main() {
  const email = process.env.DEMO_EMAIL,
    password = process.env.DEMO_PASSWORD;
  if (
    !email ||
    !password ||
    password.length < 12 ||
    password === "replace-with-a-unique-password"
  )
    throw new Error(
      "Set DEMO_EMAIL and a unique DEMO_PASSWORD (12+ characters)",
    );
  if (await db.user.findUnique({ where: { email } })) {
    console.log("Demo account exists; seed unchanged");
    return;
  }
  await db.user.create({
    data: {
      email,
      password: hash(password),
      instances: {
        create: [
          {
            hostname: "sierra-web-01",
            privateIp: "10.10.1.5",
            plan: "Sierra Starter",
            cpu: 2,
            ram: 2,
            disk: 30,
            os: "Ubuntu 24.04 LTS",
            expires: new Date(Date.now() + 30 * 86400000),
            rules: {
              create: [
                {
                  label: "SSH Access",
                  external: 20412,
                  internal: 22,
                  protocol: "TCP",
                },
                {
                  label: "Web application",
                  external: 20480,
                  internal: 80,
                  protocol: "TCP",
                },
              ],
            },
          },
          {
            hostname: "sierra-worker-02",
            privateIp: "10.10.1.6",
            plan: "Sierra Pro",
            cpu: 4,
            ram: 4,
            disk: 60,
            os: "Debian 12",
            expires: new Date(Date.now() + 30 * 86400000),
            rules: {
              create: [
                {
                  label: "SSH Access",
                  external: 20413,
                  internal: 22,
                  protocol: "TCP",
                },
              ],
            },
          },
        ],
      },
      invoices: { create: { description: "Kredit demo awal", amount: 250000 } },
    },
  });
  console.log("Seed created: demo account, 2 VPS, 3 NAT rules");
}
main()
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
