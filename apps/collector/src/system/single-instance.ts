import { createServer, type Server } from "node:net";

const LOCK_PORT = 47_811;

export function acquireSingleInstance(): Promise<Server | null> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', (err: NodeJS.ErrnoException) => {
      if (err.code === 'EADDRINUSE') resolve(null);
      else reject(err)
    });
    server.listen(LOCK_PORT, '127.0.0.1', () => resolve(server));
  });
}