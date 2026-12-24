import type { Server as HttpServer } from "http";
import { Server as SocketServer } from "socket.io";

// Real-time updates with Socket.IO.
// The frontend listens for these events and refreshes the seat map /
// live scores / leaderboard without the user reloading the page:
//   "seat:booked"         -> a station slot was booked or confirmed
//   "score:updated"       -> an admin updated a match score
//   "leaderboard:updated" -> leaderboard changed after a match update
let io: SocketServer | null = null;

export function initSocket(server: HttpServer): SocketServer {
  io = new SocketServer(server, {
    cors: {
      origin: process.env.CLIENT_URL || "http://localhost:3000",
      credentials: true,
    },
  });

  io.on("connection", (socket) => {
    console.log(`Socket connected: ${socket.id}`);
    socket.on("disconnect", () => {
      console.log(`Socket disconnected: ${socket.id}`);
    });
  });

  return io;
}

// Emit helpers are safe no-ops when Socket.IO was never initialised
// (for example in tests, where we only import the Express app).
export function emitEvent(event: string, payload: unknown): void {
  io?.emit(event, payload);
}

export function emitSeatBooked(payload: {
  bookingId: string;
  stationId: string;
  date: string;
  startTime: string;
  status: string;
}): void {
  emitEvent("seat:booked", payload);
}

export function emitScoreUpdated(match: unknown): void {
  emitEvent("score:updated", { match });
}

export function emitLeaderboardUpdated(payload: unknown = {}): void {
  emitEvent("leaderboard:updated", payload);
}
