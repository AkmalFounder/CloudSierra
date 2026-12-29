// Node 22.13+. Use an offline SQLite backup; source is opened read-only.
const { DatabaseSync } = require("node:sqlite");
const { PrismaClient } = require("@prisma/client");
const path = require("node:path");
async function main() {
  if (!process.argv[2])
    throw new Error(
      "Usage: npm run db:import-sqlite -- /absolute/path/to/backup.db",
    );
  if (!/^postgres(ql)?:/.test(process.env.DATABASE_URL || ""))
    throw new Error("Target must be PostgreSQL");
  const source = new DatabaseSync(path.resolve(process.argv[2]), {
    readOnly: true,
  });
  const db = new PrismaClient();
  const tables = [
    ["User", "user", []],
    ["Vps", "vps", ["readyAt", "expires"]],
    ["Rule", "rule", []],
    ["Domain", "domain", []],
    ["Invoice", "invoice", ["createdAt"]],
  ];
  try {
    const integrity = source.prepare("PRAGMA quick_check").get();
    if (
      Object.values(integrity)[0] !== "ok" ||
      source.prepare("PRAGMA foreign_key_check").all().length
    )
      throw new Error("SQLite integrity check failed");
    const rows = tables.map(([table, , dates]) =>
      source
        .prepare(`SELECT * FROM "${table}"`)
        .all()
        .map((row) => {
          for (const field of dates)
            if (row[field] != null) {
              row[field] = new Date(row[field]);
              if (isNaN(row[field].getTime()))
                throw new Error(`Invalid date in ${table}.${field}`);
            }
          return row;
        }),
    );
    await db.$transaction(
      async (tx) => {
        await tx.$executeRawUnsafe(
          'LOCK TABLE "User", "Session", "Vps", "Rule", "Domain", "Invoice" IN ACCESS EXCLUSIVE MODE',
        );
        for (const model of [
          "user",
          "session",
          "vps",
          "rule",
          "domain",
          "invoice",
        ])
          if (await tx[model].count())
            throw new Error(
              "Target is not empty; import cancelled without changes",
            );
        for (let i = 0; i < tables.length; i++) {
          const model = tables[i][1];
          for (let start = 0; start < rows[i].length; start += 100)
            await tx[model].createMany({
              data: rows[i].slice(start, start + 100),
            });
          if ((await tx[model].count()) !== rows[i].length)
            throw new Error("Row count mismatch");
        }
      },
      { timeout: 120000 },
    );
    console.log(
      Object.fromEntries(tables.map(([table], i) => [table, rows[i].length])),
    );
    console.log(
      "Import committed. SQLite unchanged; old login sessions intentionally not imported.",
    );
  } finally {
    source.close();
    await db.$disconnect();
  }
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
