export type Rule = {
  id: string;
  label: string;
  external: number;
  internal: number;
  protocol: string;
};
export type VPS = {
  id: string;
  hostname: string;
  status: string;
  publicIp: string;
  privateIp: string;
  plan: string;
  cpu: number;
  ram: number;
  disk: number;
  os: string;
  expires: string;
  rules: Rule[];
  domains: { id: string; hostname: string; port: number; ssl: string }[];
};
export type Data = {
  user: { email: string; balance: number };
  vps: VPS[];
  invoices: {
    id: string;
    description: string;
    amount: number;
    createdAt: string;
  }[];
};
