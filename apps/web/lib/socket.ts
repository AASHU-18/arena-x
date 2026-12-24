// lib/socket.ts — a single shared Socket.IO connection.
//
// Singleton pattern: the first call creates the connection, every
// later call returns the same one. That avoids opening a new socket
// on every page/component (which would waste server connections).
import { io, type Socket } from "socket.io-client";
import { API_URL } from "./api";

let socket: Socket | null = null;

export function getSocket(): Socket {
  if (!socket) {
    socket = io(API_URL, {
      withCredentials: true, // send the auth cookie, same as fetch
      transports: ["websocket", "polling"],
    });
  }
  return socket;
}
