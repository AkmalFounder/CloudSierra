const { DatabaseSync } = require("node:sqlite");
const { PrismaClient } = require("@prisma/client");
const assert = require("node:assert/strict");
async function main() {
  if (!process.argv[2]) throw new Error("Pass the SQLite source backup path");
  const source = new DatabaseSync(process.argv[2], { readOnly: true }),
    db = new PrismaClient();
  try {
    for (const [table, model, dates] of [
      ["User", "user", []],
      ["Vps", "vps", ["readyAt", "expires"]],
      ["Rule", "rule", []],
      ["Domain", "domain", []],
      ["Invoice", "invoice", ["createdAt"]],
    ]) {
      const rows = source.prepare(`SELECT * FROM "${table}" ORDER BY id`).all();
      const target = await db[model].findMany({ orderBy: { id: "asc" } });
      assert.equal(rows.length, target.length, `${table} count mismatch`);
      for (let i = 0; i < rows.length; i++)
        for (const field of Object.keys(rows[i])) {
          const a = rows[i][field],
            b = target[i][field];
          const equal =
            dates.includes(field) && a != null
              ? new Date(a).getTime() === new Date(b).getTime()
              : a === b;
          if (!equal)
            throw new Error(
              `${table} field mismatch: ${field} (values hidden)`,
            );
        }
      console.log(`${table}: ${rows.length} rows verified`);
    }
    console.log("All persisted fields match; sessions intentionally excluded.");
  } finally {
    source.close();
    await db.$disconnect();
  }
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
