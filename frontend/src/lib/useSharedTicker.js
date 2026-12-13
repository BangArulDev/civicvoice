'use client';

import { useSyncExternalStore } from 'react';

let currentNowMs = 0;
let timerId = null;
const listeners = new Set();

function notifyListeners() {
  currentNowMs = Date.now();
  listeners.forEach((listener) => listener());
}

function handleVisibilityChange() {
  if (typeof document !== 'undefined' && !document.hidden) {
    notifyListeners();
  }
}

function startTimerIfNeeded() {
  if (timerId !== null || typeof window === 'undefined') return;
  currentNowMs = Date.now();
  timerId = window.setInterval(() => {
    if (typeof document === 'undefined' || !document.hidden) {
      notifyListeners();
    }
  }, 1000);
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }
}

function stopTimerIfIdle() {
  if (listeners.size > 0 || timerId === null) return;
  window.clearInterval(timerId);
  timerId = null;
  if (typeof document !== 'undefined') {
    document.removeEventListener('visibilitychange', handleVisibilityChange);
  }
}

function subscribe(listener) {
  listeners.add(listener);
  startTimerIfNeeded();
  return () => {
    listeners.delete(listener);
    stopTimerIfIdle();
  };
}

function getSnapshot() {
  return currentNowMs;
}

function getServerSnapshot() {
  return 0;
}

/**
 * Mengembalikan timestamp milidetik terkini menggunakan SATU timer bersama
 * untuk seluruh komponen di halaman (otomatis dibersihkan saat unmount).
 */
export function useSharedNowMs() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
