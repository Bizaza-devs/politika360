"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** An old address: goes on to the new one, keeping the chosen country or conflict (#HU). */
export function MovedTo({ href }: { href: string }) {
  const router = useRouter();
  useEffect(() => router.replace(href + location.hash), [href, router]);
  return (
    <p className="px-5 py-16 text-center font-head text-[17px]">
      Ez az oldal ide költözött: <Link href={href} className="font-bold underline underline-offset-[3px]">Térkép</Link>
    </p>
  );
}
