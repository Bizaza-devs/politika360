"use client";

import { forwardRef } from "react";
import { createAvatar, type AvatarHandle } from "@bible-strong/avatar-react";
import filci from "@/filci.avatar.json";

// Filci: the Politika360 account creature, a little highlighter (Avatar Lab character, MIT packages).
const FilciAvatar = createAvatar(filci);

export type FilciState = "idle" | "thinking" | "happy" | "curious" | "celebrate" | "sleeping" | "waking";

type Props = {
  state?: FilciState;
  size?: number;
  followPointer?: boolean;
  settleAfterMs?: number;
  className?: string;
  label?: string;
};

export const Filci = forwardRef<AvatarHandle, Props>(function Filci(
  { state = "idle", size = 44, followPointer = false, settleAfterMs, className, label = "Filci, a Politika360 kabalája" },
  ref,
) {
  return (
    <FilciAvatar
      ref={ref}
      state={state}
      size={size}
      followPointer={followPointer}
      settleAfterMs={settleAfterMs}
      className={className}
      ariaLabel={label}
    />
  );
});
