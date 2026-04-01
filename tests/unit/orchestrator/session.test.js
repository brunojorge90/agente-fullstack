// tests/unit/orchestrator/session.test.js
import { jest } from '@jest/globals';

const mockSet = jest.fn().mockResolvedValue('OK');
const mockGet = jest.fn();
const mockDel = jest.fn().mockResolvedValue(1);

jest.unstable_mockModule('ioredis', () => ({
  default: jest.fn().mockImplementation(() => ({
    setex: mockSet,
    get: mockGet,
    del: mockDel,
    disconnect: jest.fn(),
  })),
}));

const { createSession, getSession, updateSession } = await import('../../../src/orchestrator/session.js');

describe('createSession', () => {
  beforeEach(() => { mockSet.mockReset(); mockSet.mockResolvedValue('OK'); });

  it('creates a session with analise as initial phase', async () => {
    const session = await createSession({ texto: 'build me an API', arquivos: [], repo: null });

    expect(session.fase).toBe('analise');
    expect(session.status).toBe('em_progresso');
    expect(session.sessionId).toMatch(/^[0-9a-f-]{36}$/);
    expect(mockSet).toHaveBeenCalledWith(
      expect.stringContaining('session:'),
      86400,
      expect.any(String),
    );
  });

  it('initializes outputs as null for all agents', async () => {
    const session = await createSession({ texto: 'build me an API', arquivos: [], repo: null });
    expect(session.outputs).toEqual({
      analista: null, arquiteto: null, desenvolvedor: null, qa: null, documentador: null,
    });
  });
});

describe('getSession', () => {
  it('returns parsed session when found', async () => {
    const stored = { sessionId: 'abc', fase: 'analise', status: 'em_progresso' };
    mockGet.mockResolvedValueOnce(JSON.stringify(stored));
    const session = await getSession('abc');
    expect(session).toEqual(stored);
  });

  it('returns null when session not found', async () => {
    mockGet.mockResolvedValueOnce(null);
    const session = await getSession('missing');
    expect(session).toBeNull();
  });
});

describe('updateSession', () => {
  it('merges updates into existing session', async () => {
    const existing = { sessionId: 'abc', fase: 'analise', status: 'em_progresso', outputs: { analista: null }, historico: [] };
    mockGet.mockResolvedValueOnce(JSON.stringify(existing));

    const updated = await updateSession('abc', { status: 'aguardando_aprovacao' });

    expect(updated.status).toBe('aguardando_aprovacao');
    expect(updated.fase).toBe('analise');
    expect(mockSet).toHaveBeenCalled();
  });

  it('throws when session not found', async () => {
    mockGet.mockResolvedValueOnce(null);
    await expect(updateSession('missing', {})).rejects.toThrow('Session not found: missing');
  });
});
