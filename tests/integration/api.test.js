// tests/integration/api.test.js
import { jest } from '@jest/globals';
import request from 'supertest';

const mockStartSession = jest.fn();
const mockGetSession = jest.fn();
const mockApprovePhase = jest.fn();
const mockRejectPhase = jest.fn();

jest.unstable_mockModule('../../src/orchestrator/orchestrator.js', () => ({
  startSession: mockStartSession,
  approvePhase: mockApprovePhase,
  rejectPhase: mockRejectPhase,
}));
jest.unstable_mockModule('../../src/orchestrator/session.js', () => ({
  getSession: mockGetSession,
}));

const { createServer } = await import('../../src/interfaces/api/server.js');
const app = createServer();

describe('POST /sessions', () => {
  it('creates a session and returns it', async () => {
    const session = { sessionId: 'abc', fase: 'analise', status: 'aguardando_aprovacao' };
    mockStartSession.mockResolvedValueOnce(session);

    const res = await request(app)
      .post('/sessions')
      .send({ texto: 'build a task manager', arquivos: [], repo: null });

    expect(res.status).toBe(201);
    expect(res.body.sessionId).toBe('abc');
  });

  it('returns 400 when texto is missing', async () => {
    const res = await request(app).post('/sessions').send({});
    expect(res.status).toBe(400);
  });
});

describe('GET /sessions/:id', () => {
  it('returns session when found', async () => {
    mockGetSession.mockResolvedValueOnce({ sessionId: 'abc', fase: 'arquitetura' });
    const res = await request(app).get('/sessions/abc');
    expect(res.status).toBe(200);
    expect(res.body.fase).toBe('arquitetura');
  });

  it('returns 404 when session not found', async () => {
    mockGetSession.mockResolvedValueOnce(null);
    const res = await request(app).get('/sessions/missing');
    expect(res.status).toBe(404);
  });
});

describe('POST /sessions/:id/approve', () => {
  it('approves current phase', async () => {
    mockApprovePhase.mockResolvedValueOnce({ sessionId: 'abc', fase: 'arquitetura', status: 'aguardando_aprovacao' });
    const res = await request(app).post('/sessions/abc/approve');
    expect(res.status).toBe(200);
    expect(res.body.fase).toBe('arquitetura');
  });
});

describe('POST /sessions/:id/reject', () => {
  it('rejects with feedback', async () => {
    mockRejectPhase.mockResolvedValueOnce({ sessionId: 'abc', fase: 'analise', status: 'aguardando_aprovacao' });
    const res = await request(app).post('/sessions/abc/reject').send({ feedback: 'more detail please' });
    expect(res.status).toBe(200);
    expect(mockRejectPhase).toHaveBeenCalledWith('abc', 'more detail please');
  });

  it('returns 400 when feedback is missing', async () => {
    const res = await request(app).post('/sessions/abc/reject').send({});
    expect(res.status).toBe(400);
  });
});
