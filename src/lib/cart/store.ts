"use client";

import { useSyncExternalStore } from "react";

// The bag lives in localStorage (no account needed for COD).
// Prices here are for display only: the server re-prices every order.
export type CartLine = {
  variantId: string;
  slug: string;
  name: string;
  variantLabel: string | null;
  priceCents: number;
  image: string | null;
  quantity: number;
  maxQuantity: number;
};

const KEY = "hovest-bag-v1";
const MAX_PER_LINE = 20;
const EMPTY: CartLine[] = [];

let lines: CartLine[] = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(KEY);
    lines = raw ? (JSON.parse(raw) as CartLine[]) : EMPTY;
  } catch {
    lines = EMPTY;
  }
}

function commit(next: CartLine[]) {
  lines = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // storage full or blocked: keep the in-memory bag
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      loaded = false;
      load();
      listener();
    }
  };
  window.addEventListener("storage", onStorage); // sync between tabs
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function getSnapshot() {
  load();
  return lines;
}

export const cart = {
  add(line: Omit<CartLine, "quantity">, quantity = 1) {
    load();
    const cap = Math.min(MAX_PER_LINE, line.maxQuantity);
    const existing = lines.find((l) => l.variantId === line.variantId);
    const currentQuantity = existing?.quantity ?? 0;
    const nextQuantity = Math.min(cap, currentQuantity + quantity);
    if (existing) {
      commit(
        lines.map((l) =>
          l.variantId === line.variantId
            ? { ...l, ...line, quantity: nextQuantity }
            : l,
        ),
      );
    } else {
      commit([...lines, { ...line, quantity: nextQuantity }]);
    }
    return nextQuantity > currentQuantity;
  },
  setQuantity(variantId: string, quantity: number) {
    load();
    commit(
      lines
        .map((l) =>
          l.variantId === variantId
            ? { ...l, quantity: Math.max(0, Math.min(MAX_PER_LINE, l.maxQuantity, quantity)) }
            : l,
        )
        .filter((l) => l.quantity > 0),
    );
  },
  remove(variantId: string) {
    load();
    commit(lines.filter((l) => l.variantId !== variantId));
  },
  clear() {
    commit(EMPTY);
  },
};

export function useCart() {
  const items = useSyncExternalStore(subscribe, getSnapshot, () => EMPTY);
  const count = items.reduce((n, l) => n + l.quantity, 0);
  const subtotalCents = items.reduce((n, l) => n + l.priceCents * l.quantity, 0);
  return { items, count, subtotalCents };
}
