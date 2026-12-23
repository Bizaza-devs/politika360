"use client";

import { forwardRef, useSyncExternalStore } from "react";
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

const never = () => () => {};

/**
 * Drawn in the browser only: his SVG is 75 KB, and a story page used to carry him three times in its HTML.
 * Until then an empty box of the same size keeps his place.
 */
export const Joey = forwardRef<AvatarHandle, Props>(function Joey(
  { state = "idle", size = 44, followPointer = false, settleAfterMs, className, label = "Joey, a Politika360 kabalája" },
  ref,
) {
  const mounted = useSyncExternalStore(never, () => true, () => false);
  if (!mounted) return <span role="img" aria-label={label} className={`inline-block ${className ?? ""}`} style={{ width: size, height: size }} />;
  return (
    <JoeyAvatar
      ref={ref}
      state={state}
      size={size}
      followPointer={followPointer}
      settleAfterMs={settleAfterMs}
      className={`joey ${className ?? ""}`}
      ariaLabel={label}
    />
  );
});
