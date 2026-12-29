import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { hash } from "../lib/password";
import type { Data } from "../lib/types";
const base = process.env.TEST_BASE_URL || "http://localhost:3000";
const db = new PrismaClient();
const email = `test-${randomUUID()}@cloudsierra.test`,
  password = randomUUID();
let userId = "",
  cookie = "",
  checks = 0;
async function call(
  path: string,
  method = "GET",
  body?: unknown,
  expected = 200,
  auth = cookie,
) {
  const response = await fetch(base + "/api/" + path, {
    method,
    headers: { origin: base, cookie: auth, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await response.json();
  assert.equal(response.status, expected, JSON.stringify(json));
  checks++;
  return { response, json };
}
async function main() {
  try {
    const user = await db.user.create({
      data: { email, password: hash(password), balance: 200000 },
    });
    userId = user.id;
    await call("vps", "GET", undefined, 401, "");
    await call("auth", "POST", { email, password: "invalid" }, 401, "");
    const login = await call("auth", "POST", { email, password }, 200, "");
    cookie = login.response.headers.get("set-cookie")!.split(";")[0];
    assert.match(login.response.headers.get("set-cookie")!, /HttpOnly/i);
    const csrf = await fetch(base + "/api/billing", {
      method: "POST",
      headers: {
        cookie,
        origin: "https://other.test",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ amount: 10000, method: "QRIS" }),
    });
    assert.equal(csrf.status, 403);
    checks++;
    const { json: deployed } = await call("vps", "POST", {
      hostname: "integration-vps",
      plan: "Sierra Nano",
      os: "Debian 12",
      cycle: "monthly",
    });
    const vpsId = deployed.id;
    let state = (await call("vps")).json as Data;
    assert.equal(state.user.balance, 181000);
    assert.equal(state.vps[0].status, "Deploying");
    assert.equal("rootPassword" in state.vps[0], false);
    await db.vps.update({
      where: { id: vpsId },
      data: { readyAt: new Date(Date.now() - 1000) },
    });
    state = (await call("vps")).json;
    assert.equal(state.vps[0].status, "Running");
    await call("vps", "PATCH", { vpsId, action: "stop" });
    state = (await call("vps")).json;
    assert.equal(state.vps[0].status, "Stopped");
    await call("vps", "PATCH", { vpsId, action: "start" });
    const ext = 50000 + Math.floor(Math.random() * 10000);
    await call("port-forwarding", "POST", {
      vpsId,
      label: "Integration",
      external: ext,
      internal: 80,
      protocol: "TCP",
    });
    await call(
      "port-forwarding",
      "POST",
      {
        vpsId,
        label: "Conflict",
        external: ext,
        internal: 22,
        protocol: "TCP/UDP",
      },
      400,
    );
    await call("port-forwarding", "POST", {
      vpsId,
      label: "UDP allowed",
      external: ext,
      internal: 80,
      protocol: "UDP",
    });
    await call(
      "port-forwarding",
      "POST",
      {
        vpsId,
        label: "Invalid",
        external: 70000,
        internal: 22,
        protocol: "TCP",
      },
      400,
    );
    state = (await call("vps")).json;
    const ruleId = state.vps[0].rules.find((r) => r.protocol === "TCP")!.id;
    await call("port-forwarding", "PATCH", {
      vpsId,
      id: ruleId,
      label: "Edited",
      external: ext,
      internal: 8080,
      protocol: "TCP",
    });
    state = (await call("vps")).json;
    assert.equal(
      state.vps[0].rules.find((r) => r.id === ruleId)!.internal,
      8080,
    );
    await call("port-forwarding", "DELETE", { vpsId, id: ruleId });
    const concurrent = await Promise.all(
      [1, 2].map(() =>
        fetch(base + "/api/port-forwarding", {
          method: "POST",
          headers: { origin: base, cookie, "Content-Type": "application/json" },
          body: JSON.stringify({
            vpsId,
            label: "Concurrent NAT",
            external: ext + 1,
            internal: 80,
            protocol: "TCP",
          }),
        }),
      ),
    );
    assert.deepEqual(
      concurrent.map((r) => r.status).sort(),
      [200, 400],
      "Concurrent NAT claims must not both succeed",
    );
    checks += 2;
    await call(
      "vps",
      "PATCH",
      { vpsId: "another-users-id", action: "stop" },
      404,
    );
    await call("domains", "POST", {
      vpsId,
      hostname: `${randomUUID()}.example.test`,
      port: 8080,
    });
    state = (await call("vps")).json;
    assert.equal(state.vps[0].domains[0].ssl, "Pending (simulasi)");
    await call("domains", "DELETE", { vpsId, id: state.vps[0].domains[0].id });
    await call("billing", "POST", { amount: 10000, method: "QRIS" });
    state = (await call("vps")).json;
    assert.equal(state.user.balance, 181000);
    assert.equal(state.invoices.length, 2);
    await call(
      "vps",
      "POST",
      {
        hostname: "too-expensive",
        plan: "Sierra Business",
        os: "Debian 12",
        cycle: "yearly",
      },
      400,
    );
    state = (await call("vps")).json;
    assert.equal(state.user.balance, 181000);
    assert.equal(state.vps.length, 1);
    await call("vps", "PATCH", {
      vpsId,
      action: "reinstall",
      os: "Ubuntu 24.04 LTS",
      password: "valid-test-password",
    });
    state = (await call("vps")).json;
    assert.equal(state.vps[0].os, "Ubuntu 24.04 LTS");
    assert.equal("rootPassword" in state.vps[0], false);
    await call("logout", "POST", {});
    await call("vps", "GET", undefined, 401);
    console.log(
      `PASS: ${checks} API checks; auth, CSRF, deploy, balance, power, NAT CRUD/conflicts, domains, reinstall, logout`,
    );
  } finally {
    if (userId) await db.user.delete({ where: { id: userId } });
    await db.$disconnect();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
