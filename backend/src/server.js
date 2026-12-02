import http from 'node:http';
import { Server as SocketIOServer } from 'socket.io';
import { createApp } from './app.js';
import { connectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { registerSocketHandlers } from './socket/index.js';

async function startServer() {
  await connectDatabase();

  const app = createApp();
  const server = http.createServer(app);

  const io = new SocketIOServer(server, {
    cors: {
      origin: env.clientUrl.split(',').map((o) => o.trim()),
      methods: ['GET', 'POST'],
    },
    pingInterval: 15000,
    pingTimeout: 10000,
  });

  app.set('io', io);
  registerSocketHandlers(io);

  server.listen(env.port, () => {
    console.log(`[Server] SOUL UNFILTERED backend listening on port ${env.port}`);
  });
}

startServer().catch((err) => {
  console.error('[Fatal] Failed to start server:', err);
  process.exit(1);
});

