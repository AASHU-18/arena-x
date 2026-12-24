// Server entry point: loads .env, wraps the Express app in an HTTP server,
// attaches Socket.IO to the same server, and starts listening.
import "dotenv/config";
import { createServer } from "http";
import app from "./app";
import { initSocket } from "./socket";

const PORT = Number(process.env.PORT) || 4000;

const server = createServer(app);
initSocket(server);

server.listen(PORT, () => {
  console.log(`Arena X API running on http://localhost:${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/api/health`);
});
