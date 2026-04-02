// src/interfaces/api/server.js
import express from 'express';
import { router } from './routes.js';

export function createServer() {
  const app = express();
  app.use(express.json());
  app.use('/sessions', router);
  return app;
}
