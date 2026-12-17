import type { ClientMessage, ServerMessage } from "@redline/shared";

// One WebSocket to one room, with automatic reconnects. Knows nothing about rooms or races:
// it hands every message to whoever opened it.

export type Connection = {
  readonly send: (msg: ClientMessage) => void;
  readonly close: () => void;
};

export type ConnectionHandlers = {
  readonly onOpen: () => void; // connected (first time or after a reconnect): time to send join
  readonly onMessage: (msg: ServerMessage) => void;
  readonly onDrop: () => void; // lost the connection, trying again
  readonly onEnd: () => void; // gone for good
};

const MAX_RETRIES = 5; // waits 0.5, 1, 2, 4, 8 s between tries

// ws:// on http (local dev), wss:// on https (the live site). Same host: Vite's proxy or the Worker.
const roomUrl = (code: string): string =>
  `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/api/rooms/${code}/ws`;

export const connect = (code: string, handlers: ConnectionHandlers): Connection => {
  let ws: WebSocket | null = null;
  let everOpened = false;
  let retries = 0;
  let stopped = false; // we closed it on purpose
  let retryTimer: ReturnType<typeof setTimeout> | undefined;

  const open = (): void => {
    const socket = new WebSocket(roomUrl(code));
    ws = socket;
    socket.onopen = () => {
      everOpened = true;
      retries = 0;
      handlers.onOpen();
    };
    // Our own server sends these, so we trust the shape (the server checks everything we send it).
    socket.onmessage = (e) => {
      if (typeof e.data === "string") handlers.onMessage(JSON.parse(e.data) as ServerMessage);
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