"use client";

import { useEffect, useRef, useState } from "react";

export const LIVE_URL = "/api/pg/live";
export const DASHBOARD_EVENT = "dashboard";
export const NOTIFICATIONS_EVENT = "notifications";

export interface LiveSubscription<T> {
  connected: boolean;
  lastUpdate: T | null;
}

interface Subscriber {
  eventName: string;
  onConnection: (connected: boolean) => void;
  onData: (data: string) => void;
}

const subscribers = new Set<Subscriber>();
let source: EventSource | null = null;
let sourceOpen = false;

const announce = (open: boolean) => {
  sourceOpen = open;
  subscribers.forEach(({ onConnection }) => onConnection(open));
};

const connect = () => {
  const opened = new EventSource(LIVE_URL, { withCredentials: true });
  opened.onopen = () => announce(true);
  opened.onerror = () => announce(false);
  [DASHBOARD_EVENT, NOTIFICATIONS_EVENT].forEach((name) =>
    opened.addEventListener(name, (event) => {
      announce(true);
      subscribers.forEach(({ eventName, onData }) => {
        if (eventName === name) onData((event as MessageEvent<string>).data);
      });
    }),
  );
  source = opened;
};

const subscribe = (subscriber: Subscriber) => {
  if (!source || source.readyState === source.CLOSED) connect();
  subscribers.add(subscriber);
  subscriber.onConnection(sourceOpen);

  return () => {
    subscribers.delete(subscriber);
    if (subscribers.size > 0) return;
    source?.close();
    source = null;
    sourceOpen = false;
  };
};

/**
 * Subscribes to one named server-pushed event over Server-Sent Events.
 *
 * Every subscription on the page shares one stream, because browsers allow
 * only six HTTP/1.1 connections per host across all tabs.
 *
 * Callers keep polling while `connected` is false, so a dropped stream
 * degrades to the previous behaviour rather than a frozen page. EventSource
 * reconnects on its own, which flips `connected` back without extra work.
 */
export function useLiveEvent<T>(
  eventName: string,
  onUpdate: (payload: T) => void,
  enabled = true,
): LiveSubscription<T> {
  const [connected, setConnected] = useState(false);
  const [lastUpdate, setLastUpdate] = useState<T | null>(null);
  const handlerRef = useRef(onUpdate);

  useEffect(() => {
    handlerRef.current = onUpdate;
  }, [onUpdate]);

  useEffect(() => {
    if (!enabled || typeof EventSource === "undefined") {
      setConnected(false);
      return;
    }

    try {
      return subscribe({
        eventName,
        onConnection: setConnected,
        onData: (data) => {
          let payload: T;
          try {
            payload = JSON.parse(data) as T;
          } catch {
            return;
          }
          setLastUpdate(payload);
          handlerRef.current(payload);
        },
      });
    } catch {
      setConnected(false);
    }
  }, [enabled, eventName]);

  return { connected, lastUpdate };
}

export function useLiveDashboard<T>(
  onUpdate: (payload: T) => void,
  enabled = true,
): LiveSubscription<T> {
  return useLiveEvent(DASHBOARD_EVENT, onUpdate, enabled);
}
