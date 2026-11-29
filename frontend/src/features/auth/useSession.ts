import { useSyncExternalStore } from "react";
import { getStatus, subscribe } from "./session";

export function useSession() {
  return useSyncExternalStore(subscribe, getStatus);
}
