import http from 'node:http';
import { routeRequest } from './modules/router.js';
import { logRequest } from './modules/logger.js';

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '127.0.0.1';

const server = http.createServer(async (req, res) => {
  const startedAt = performance.now();
  let statusCode = 500;

  try {
    statusCode = await routeRequest(req, res);
  } catch (err) {
    console.error('Unhandled server error:', err);
    statusCode = 500;
    if (!res.headersSent) {
      const payload = JSON.stringify({ error: 'Internal Server Error' });
      res.writeHead(500, {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Length': Buffer.byteLength(payload, 'utf-8'),
        'X-Content-Type-Options': 'nosniff'
      });
      res.end(payload);
    }
  } finally {
    const durationMs = performance.now() - startedAt;
    await logRequest(req.method || 'UNKNOWN', req.url || '/', statusCode, durationMs);
  }
});

server.on('clientError', (err, socket) => {
  console.warn('Client socket error:', err.message);
  if (!socket.destroyed) {
    socket.end('HTTP/1.1 400 Bad Request\r\nContent-Type: text/plain\r\n\r\nBad Request');
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Workout Logger server running at http://localhost:${PORT}`);
});