import { useSyncExternalStore } from "react";

/**
 * Whether the demo party is revealed (account finished and meetup paid, both
 * simulated). Kept for the tab only, like the rest of the demo.
 */
const key = "demo-party-revealed";
const event = "demo-party-revealed-change";

function subscribe(callback: () => void) {
  window.addEventListener(event, callback);
  return () => window.removeEventListener(event, callback);
}

export function isRevealed(): boolean {
  return sessionStorage.getItem(key) === "1";
}

export function setRevealed(revealed: boolean) {
  if (revealed) sessionStorage.setItem(key, "1");
  else sessionStorage.removeItem(key);
  window.dispatchEvent(new Event(event));
}

export function useRevealed(): boolean {
  return useSyncExternalStore(subscribe, isRevealed, () => false);
}
