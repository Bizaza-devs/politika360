"use client";

import { forwardRef } from "react";
import { createAvatar, type AvatarHandle } from "@bible-strong/avatar-react";
import joey from "@/joey.avatar.json";

// Joey: the Politika360 account creature, a little highlighter (Avatar Lab character, MIT packages).
const JoeyAvatar = createAvatar(joey);

export type JoeyState = "idle" | "thinking" | "happy" | "curious" | "celebrate" | "sleeping" | "waking";

type Props = {
  state?: JoeyState;
  size?: number;
  followPointer?: boolean;
  settleAfterMs?: number;
  className?: string;
  label?: string;
};

export const Joey = forwardRef<AvatarHandle, Props>(function Joey(
  { state = "idle", size = 44, followPointer = false, settleAfterMs, className, label = "Joey, a Politika360 kabalája" },
  ref,
) {
  return (
    <JoeyAvatar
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
