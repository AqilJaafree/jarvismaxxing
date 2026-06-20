import type { Mandate } from "./mandate";

let active: Mandate | null = null;

export function setMandate(m: Mandate) {
  active = m;
}

export function getMandate(): Mandate | null {
  return active;
}

export function clearMandate() {
  active = null;
}
