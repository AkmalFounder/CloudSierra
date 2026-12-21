const { chromium } = require("playwright");
const { PrismaClient } = require("@prisma/client");
const { randomUUID, randomBytes, scryptSync } = require("node:crypto");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const db = new PrismaClient();
const base = process.env.TEST_BASE_URL || "http://localhost:3000";
async function main() {
  const email = `browser-${randomUUID()}@cloudsierra.test`,
    password = randomUUID(),
    salt = randomBytes(16).toString("hex");
  const user = await db.user.create({
    data: {
      email,
      password: salt + ":" + scryptSync(password, salt, 64).toString("hex"),
      balance: 250000,
    },
  });
  let browser;
  try {
    browser = await chromium.launch({
      headless: true,
      ...(process.env.CHROMIUM_PATH
        ? { executablePath: process.env.CHROMIUM_PATH }
        : {}),
    });
    const page = await browser.newPage({
      viewport: { width: 1440, height: 1000 },
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(base + "/login");
    await page.getByLabel("Alamat email").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Masuk ke Console" }).click();
    await page.waitForURL("**/vps");
    await page
      .getByRole("heading", { name: "Virtual Private Server" })
      .waitFor();
    await page.getByRole("link", { name: "Deploy VPS", exact: true }).click();
    await page.getByLabel("Hostname", { exact: true }).fill("browser-web-01");
    await page
      .getByRole("button", { name: "Deploy Instance", exact: true })
      .click();
    await page.waitForURL(/\/vps\/(?!deploy)[^/]+$/);
    await page.getByRole("heading", { name: "browser-web-01" }).waitFor();
    await page
      .getByRole("button", { name: "Port Forwarding", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Tambah Port", exact: true })
      .click();
    await page.getByLabel("Nama layanan").fill("Browser test");
    await page.getByLabel("Port eksternal (1024–65535)").fill("49123");
    await page.getByRole("button", { name: "Simpan aturan" }).click();
    await page
      .getByRole("cell", { name: "Browser test", exact: true })
      .waitFor();
    await page.getByRole("button", { name: "Edit port", exact: true }).click();
    await page.getByLabel("Port internal", { exact: true }).fill("8080");
    await page.getByRole("button", { name: "Simpan aturan" }).click();
    await page.getByRole("cell", { name: /:8080/ }).waitFor();
    fs.mkdirSync("test-results", { recursive: true });
    await page.screenshot({
      path: "test-results/ports-desktop.png",
      fullPage: true,
    });
    page.on("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "Hapus port", exact: true }).click();
    await page
      .getByText("Belum ada aturan. Tambahkan port pertama Anda.")
      .waitFor();
    await page
      .getByRole("link", { name: "Billing & Credits", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Top-Up Saldo", exact: true })
      .click();
    await page.getByLabel("Nominal (IDR)").fill("10000");
    await page
      .getByRole("button", { name: "Konfirmasi top-up simulasi" })
      .click();
    await page
      .getByRole("cell", { name: "Top-up QRIS (simulasi)", exact: true })
      .waitFor();
    const after = await db.user.findUnique({ where: { id: user.id } });
    assert.equal(after.balance, 221000);
    await page
      .getByRole("link", { name: "Virtual Private Server", exact: true })
      .click();
    await page
      .getByRole("heading", { name: "Virtual Private Server" })
      .waitFor();
    await page.screenshot({
      path: "test-results/dashboard-desktop.png",
      fullPage: true,
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({
      path: "test-results/dashboard-mobile.png",
      fullPage: true,
    });
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
      true,
      "No mobile page overflow",
    );
    await page.getByRole("button", { name: "Toggle navigasi" }).click();
    await page
      .getByRole("link", { name: "Billing & Credits", exact: true })
      .click();
    await page.waitForURL("**/billing");
    await page
      .getByRole("button", { name: "Top-Up Saldo", exact: true })
      .click();
    await page.keyboard.press("Escape");
    assert.equal(
      await page.locator("dialog").count(),
      0,
      "Escape closes modal",
    );
    assert.deepEqual(errors, [], "No browser exceptions");
    console.log(
      "PASS: desktop/mobile login, deploy, NAT create/edit/delete, billing top-up, navigation, Escape, no overflow or JS errors",
    );
  } finally {
    if (browser) await browser.close();
    await db.user.delete({ where: { id: user.id } });
    await db.$disconnect();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
