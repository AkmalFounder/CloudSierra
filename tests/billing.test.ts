import { test } from "node:test";
import assert from "node:assert/strict";
import { invoiceDetails, ledgerLabel } from "../lib/billing";

test("payment requests expire exactly 24 hours after issue", () => {
  const invoice = { id: "abc12345678", description: "Permintaan top-up Virtual Account Mandiri", createdAt: "2026-12-31T23:00:00Z" };
  const deadline = Date.parse("2027-01-01T23:00:00Z");
  assert.equal(invoiceDetails(invoice, deadline - 1).status, "Pending");
  assert.equal(invoiceDetails(invoice, deadline).status, "Expired");
  assert.equal(invoiceDetails(invoice).reference, "INV-202612-12345678");
});

test("historical credits remain posted ledger entries", () => {
  assert.equal(ledgerLabel("Kredit demo awal"), "Kredit pembukaan akun");
  assert.equal(invoiceDetails({id:"old",description:"Top-up QRIS (simulasi)",createdAt:"2026-01-01"}).status,"Dibukukan");
});
