import { useSyncExternalStore } from "react";
import { getRegion, serverRegion, subscribeRegion } from "./region";

/** The reader's country and language; Hungary and Hungarian in the static HTML and the first render. */
export const useRegion = () => useSyncExternalStore(subscribeRegion, getRegion, serverRegion);
