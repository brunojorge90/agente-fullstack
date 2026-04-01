// src/orchestrator/session.js
import Redis from 'ioredis';
import { randomUUID } from 'crypto';

const SESSION_TTL = 86400; // 24 hours

function getRedis() {
  return new Redis(process.env.REDIS_URL || 'redis://localhost:6379');
}

export async function createSession(input) {
  const redis = getRedis();
  const sessionId = randomUUID();
  const session = {
    sessionId,
    status: 'em_progresso',
    fase: 'analise',
    input,
    outputs: { analista: null, arquiteto: null, desenvolvedor: null, qa: null, documentador: null },
    historico: [],
    rejeicoes: {},
  };
  await redis.setex(`session:${sessionId}`, SESSION_TTL, JSON.stringify(session));
  redis.disconnect();
  return session;
}

export async function getSession(sessionId) {
  const redis = getRedis();
  const data = await redis.get(`session:${sessionId}`);
  redis.disconnect();
  if (!data) return null;
  return JSON.parse(data);
}

export async function updateSession(sessionId, updates) {
  const redis = getRedis();
  const data = await redis.get(`session:${sessionId}`);
  if (!data) {
    redis.disconnect();
    throw new Error(`Session not found: ${sessionId}`);
  }
  const session = { ...JSON.parse(data), ...updates };
  await redis.setex(`session:${sessionId}`, SESSION_TTL, JSON.stringify(session));
  redis.disconnect();
  return session;
}
