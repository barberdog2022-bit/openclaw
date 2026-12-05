import { once } from "node:events";
import net from "node:net";
import { expect, it } from "vitest";
import { createLoopbackConnectOptions } from "./loopback-connect.js";

it.each([
  { family: 4, host: "127.0.0.1" },
  { family: 6, host: "::1" },
])("connects with an explicitly selected IPv$family lookup", async ({ family, host }) => {
  const server = net.createServer((socket) => socket.end("loopback"));
  let socket: net.Socket | undefined;
  try {
    server.listen(0, host);
    try {
      await once(server, "listening");
    } catch (err: unknown) {
      const code =
        typeof err === "object" && err !== null ? (err as { code?: unknown }).code : undefined;
      if (family === 6 && (code === "EAFNOSUPPORT" || code === "EADDRNOTAVAIL")) {
        return; // IPv6 not available in this environment
      }
      throw err;
    }
    const address = server.address();
    if (!address || typeof address === "string") {
      throw new Error("Expected a TCP listener");
    }
    socket = net.connect({ ...createLoopbackConnectOptions(address.port), family });
    let response = "";
    for await (const chunk of socket) {
      response += chunk.toString();
    }
    expect(response).toBe("loopback");
  } finally {
    socket?.destroy();
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });
  }
});
