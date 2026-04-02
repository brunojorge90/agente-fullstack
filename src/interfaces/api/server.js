// src/interfaces/api/server.js
import express from 'express';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { router } from './routes.js';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const WEB_DIST = join(__dirname, '../../../web/dist');

export function createServer() {
  const app = express();
  app.use(express.json());
  app.use('/sessions', router);
  app.use(express.static(WEB_DIST));
  app.get('*', (req, res) => res.sendFile(join(WEB_DIST, 'index.html')));
  return app;
}
