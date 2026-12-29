type Invoice = { id: string; description: string; createdAt: string };

export function ledgerLabel(value: string) {
  return value
    .replace(/\s*\(simulasi\)$/i, "")
    .replace(/^Kredit demo awal$/, "Kredit pembukaan akun");
}

export function invoiceDetails(invoice: Invoice, now = Date.now()) {
  const created = new Date(invoice.createdAt);
  const deadline = new Date(created.getTime() + 86400000);
  const period = created.toISOString().slice(0, 7).replace("-", "");
  const isRequest = invoice.description.startsWith("Permintaan top-up ");
  return {
    reference: `INV-${period}-${invoice.id.slice(-8).toUpperCase()}`,
    isRequest,
    deadline,
    status: isRequest
      ? now >= deadline.getTime()
        ? "Expired"
        : "Pending"
      : invoice.description.startsWith("Deploy ")
        ? "Paid"
        : "Dibukukan",
  };
}
