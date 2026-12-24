import type { Metadata } from "next";
import { MovedTo } from "@/components/shell/MovedTo";

export const metadata: Metadata = { title: "Térkép – Politika360", robots: { index: false } };

export default function Moved() {
  return <MovedTo href="/terkep/europa/" />;
}
