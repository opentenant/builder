export type Tab = "apps" | "platform" | "repos" | "dns" | "settings";
export type Tip =
  | "apierr"
  | "eso"
  | "esoinst"
  | "esook"
  | "pinned"
  | "dns1"
  | "conn1"
  | "noprov";
export interface Warn {
  n: string;
  h: string;
  c: number;
  alt: { h: string; c: number };
}
export interface WlInfo {
  d: string;
  ver: string;
  pub: string;
}
export interface Toast {
  msg: string;
  bad?: boolean;
  acts?: [string, () => void][];
}
