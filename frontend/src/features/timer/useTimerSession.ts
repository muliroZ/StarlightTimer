import { useSyncExternalStore } from "react";
import { getTimerSessionSnapshot, subscribeTimerSession } from "./timerSession";
import type { TimerSessionSnapshot } from "./timerSession";

export function useTimerSession(): TimerSessionSnapshot {
  return useSyncExternalStore(subscribeTimerSession, getTimerSessionSnapshot, getTimerSessionSnapshot);
}