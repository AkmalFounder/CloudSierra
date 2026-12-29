const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const file = process.argv[2];
if (!file) throw new Error("Pass a new .dump output path");
const url = new URL(process.env.DATABASE_URL);
if (!["postgres:", "postgresql:"].includes(url.protocol))
  throw new Error("PostgreSQL URL required");
url.searchParams.delete("schema"); // Prisma-only parameter is not accepted by libpq.
const password = decodeURIComponent(url.password);
url.password = ""; // Do not expose the password through process arguments.
const fd = fs.openSync(path.resolve(file), "wx", 0o600);
try {
  const result = spawnSync(
    process.env.PG_DUMP_BINARY || "pg_dump",
    ["--dbname", url.toString(), "--format=custom", "--no-owner", "--no-acl"],
    {
      env: { ...process.env, ...(password ? { PGPASSWORD: password } : {}) },
      stdio: ["ignore", fd, "pipe"],
    },
  );
  if (result.error || result.status !== 0)
    throw new Error(
      "pg_dump failed; check connectivity and PostgreSQL client version. Partial backup must not be used.",
    );
  console.log("PostgreSQL backup completed");
} finally {
  fs.closeSync(fd);
}
