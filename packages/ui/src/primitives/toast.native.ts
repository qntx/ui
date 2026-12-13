import { AccessibilityInfo } from "react-native";

import { haptics } from "../platform/haptics";
import type { ToastAction, ToastModule, ToastTone } from "./toast.types";

export type ToastEntry = {
  id: string;
  message: string;
  action?: ToastAction | undefined;
  tone?: ToastTone | undefined;
};

const DURATION_MS = 4000;

let entries: ToastEntry[] = [];
let counter = 0;
const listeners = new Set<() => void>();
const timers = new Map<string, ReturnType<typeof setTimeout>>();

function emit(): void {
  for (const listener of listeners) {
    listener();
  }
}

export function subscribeToasts(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getToasts(): ToastEntry[] {
  return entries;
}

function remove(id: string): void {
  const timer = timers.get(id);
  if (timer !== undefined) {
    clearTimeout(timer);
    timers.delete(id);
  }
  if (entries.some((entry) => entry.id === id)) {
    entries = entries.filter((entry) => entry.id !== id);
    emit();
  }
}

export const toast: ToastModule = {
  show(options) {
    if (options.tone === "danger") {
      haptics.error();
    }
    const id = `toast-${++counter}`;
    entries = [
      ...entries,
      { id, message: options.message, action: options.action, tone: options.tone },
    ];
    AccessibilityInfo.announceForAccessibility(options.message);
    timers.set(
      id,
      setTimeout(() => {
        remove(id);
      }, DURATION_MS),
    );
    emit();
    return id;
  },
  dismiss(id) {
    remove(id);
  },
};
