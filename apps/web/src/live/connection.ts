import type { ClientMessage, ServerMessage } from "@redline/shared";

// One WebSocket with automatic reconnects: a room's (/api/rooms/CODE/ws) or your hub's (/api/players/me/ws).
// Knows nothing about rooms or races: it hands every message to whoever opened it.
// Out: what we send. In: what arrives. Generic (<Out, In>) so each socket keeps its own message types.

export type Connection<Out = ClientMessage> = {
  readonly send: (msg: Out) => void;
  readonly close: () => void;
};

export type ConnectionHandlers<In = ServerMessage> = {
  readonly onOpen: () => void; // connected (first time or after a reconnect): time to send join
  readonly onMessage: (msg: In) => void;
  readonly onDrop: () => void; // lost the connection, trying again
  readonly onEnd: () => void; // gone for good
};

const MAX_RETRIES = 5; // waits 0.5, 1, 2, 4, 8 s between tries

// ws:// on http (local dev), wss:// on https (the live site). Same host: Vite's proxy or the Worker.
const socketUrl = (path: string): string => `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}${path}`;

export const roomPath = (code: string): string => `/api/rooms/${code}/ws`;
export const HUB_PATH = "/api/players/me/ws";

// Room messages come from our own room server, so their shape is trusted (the server checks everything we send it).
// Text that isn't JSON at all is dropped.
export const readRoomMessage = (text: string): ServerMessage | null => {
  try {
    return JSON.parse(text) as ServerMessage;
  } catch {
    return null;
  }
};

// parse: text → a message, or null to drop it (readRoomMessage for rooms, parseHubMessage for the hub).
export const connect = <Out = ClientMessage, In = ServerMessage>(
  path: string,
  handlers: ConnectionHandlers<In>,
  parse: (text: string) => In | null,
): Connection<Out> => {
  let ws: WebSocket | null = null;
  let everOpened = false;
  let retries = 0;
  let stopped = false; // we closed it on purpose
  let retryTimer: ReturnType<typeof setTimeout> | undefined;

  const open = (): void => {
    const socket = new WebSocket(socketUrl(path));
    ws = socket;
    socket.onopen = () => {
      everOpened = true;
      retries = 0;
      handlers.onOpen();
    };
    socket.onmessage = (e) => {
      if (typeof e.data !== "string") return;
      const msg = parse(e.data);
      if (msg !== null) handlers.onMessage(msg);
    };
    socket.onclose = (e) => {
      ws = null;
      // Don't retry when: we closed it, the server closed it on purpose (1000: left, turned away,
      // room over), it never connected at all (no such room), or we're out of tries.
      if (stopped || e.code === 1000 || !everOpened || retries >= MAX_RETRIES) {
        handlers.onEnd();
        return;
      }
      handlers.onDrop();
      retryTimer = setTimeout(open, 500 * 2 ** retries);
      retries++;
    };
  };

  open();

  return {
    send: (msg) => {
      if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
    },
    close: () => {
      stopped = true;
      clearTimeout(retryTimer);
      ws?.close(1000, "bye");
    },
  };
};