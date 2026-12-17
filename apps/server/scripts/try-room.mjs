// Two pretend players join a room and ready up, against your local server (or a URL you pass).
// Run from the repo root, with `npm run dev:server` going:  node apps/server/scripts/try-room.mjs
const BASE = process.argv[2] ?? "http://localhost:8787";
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// 1. Havoc creates a room
const res = await fetch(`${BASE}/api/rooms`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ finishM: 402.336, difficulty: "sport", stake: 100, carId: "corvette-z06" }),
});
const { code } = await res.json();
console.log(`room ${code}`);

// A socket that joins as `name` and prints everything it receives, one line each
const connect = (name, carId) =>
  new Promise((resolve) => {
    const ws = new WebSocket(`${BASE.replace(/^http/, "ws")}/api/rooms/${code}/ws`);
    ws.onopen = () => {
      ws.send(JSON.stringify({ type: "join", playerId: `test-${name}`, name, carId }));
      resolve(ws);
    };
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      const line = m.type === "room"
        ? `${m.room.phase} · ${m.room.players.map((p) => p.name + (p.ready ? " ✓" : "")).join(" vs ")} · wallet ${m.room.credits}`
        : JSON.stringify(m);
      console.log(`${name.padEnd(5)} ← ${m.type.padEnd(5)} ${line}`);
    };
  });

// 2. Both join, 3. both ready → the server takes the stakes and sends the start
const havoc = await connect("Havoc", "corvette-z06");
await wait(300);
const jay = await connect("Jay", "mustang-gt");
await wait(300);
havoc.send(JSON.stringify({ type: "ready" }));
await wait(300);
jay.send(JSON.stringify({ type: "ready" }));
await wait(1000);
havoc.close();
jay.close();