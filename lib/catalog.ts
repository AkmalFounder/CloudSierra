export const plans = [
  { name: "Sierra Nano", cpu: 1, ram: 1, disk: 15, price: 19000 },
  { name: "Sierra Starter", cpu: 2, ram: 2, disk: 30, price: 39000 },
  { name: "Sierra Pro", cpu: 4, ram: 4, disk: 60, price: 79000 },
  { name: "Sierra Business", cpu: 8, ram: 8, disk: 120, price: 149000 },
];
export const systems = [
  "Ubuntu 22.04 LTS",
  "Ubuntu 24.04 LTS",
  "Debian 12",
  "AlmaLinux 9",
] as const;
export const rupiah = (value: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);
export function conflicts(a: string, b: string) {
  return a === b || a === "TCP/UDP" || b === "TCP/UDP";
}
