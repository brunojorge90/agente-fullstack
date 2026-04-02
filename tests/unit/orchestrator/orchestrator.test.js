// tests/unit/orchestrator/orchestrator.test.js
import { jest } from '@jest/globals';

const mockCreateSession = jest.fn();
const mockGetSession = jest.fn();
const mockUpdateSession = jest.fn();
const mockRunAnalista = jest.fn();
const mockRunArquiteto = jest.fn();
const mockRunDesenvolvedor = jest.fn();
const mockRunQA = jest.fn();
const mockRunDocumentador = jest.fn();
const mockWriteSessionOutput = jest.fn();

jest.unstable_mockModule('../../../src/orchestrator/session.js', () => ({
  createSession: mockCreateSession,
  getSession: mockGetSession,
  updateSession: mockUpdateSession,
}));
jest.unstable_mockModule('../../../src/agents/analista.js', () => ({ runAnalista: mockRunAnalista }));
jest.unstable_mockModule('../../../src/agents/arquiteto.js', () => ({ runArquiteto: mockRunArquiteto }));
jest.unstable_mockModule('../../../src/agents/desenvolvedor.js', () => ({ runDesenvolvedor: mockRunDesenvolvedor }));
jest.unstable_mockModule('../../../src/agents/qa.js', () => ({ runQA: mockRunQA }));
jest.unstable_mockModule('../../../src/agents/documentador.js', () => ({ runDocumentador: mockRunDocumentador }));
jest.unstable_mockModule('../../../src/orchestrator/fileWriter.js', () => ({ writeSessionOutput: mockWriteSessionOutput }));

const { startSession, startPhase, approvePhase, rejectPhase } = await import('../../../src/orchestrator/orchestrator.js');

const baseSession = {
  sessionId: 'sess-1',
  fase: 'analise',
  status: 'em_progresso',
  input: { texto: 'build API', arquivos: [], repo: null },
  outputs: { analista: null, arquiteto: null, desenvolvedor: null, qa: null, documentador: null },
  historico: [],
  rejeicoes: {},
};

beforeEach(() => {
  mockCreateSession.mockReset();
  mockGetSession.mockReset();
  mockUpdateSession.mockReset();
  mockRunAnalista.mockReset();
  mockRunArquiteto.mockReset();
  mockRunDesenvolvedor.mockReset();
  mockRunQA.mockReset();
  mockRunDocumentador.mockReset();
  mockWriteSessionOutput.mockReset();
});

describe('startSession', () => {
  it('creates session and runs analista', async () => {
    mockCreateSession.mockResolvedValueOnce(baseSession);
    mockRunAnalista.mockResolvedValueOnce({ problema: 'x', requisitos: [], restricoes: [], stackSugerida: [], duvidas: [] });
    mockUpdateSession.mockResolvedValue({ ...baseSession });

    const result = await startSession({ texto: 'build API', arquivos: [], repo: null });

    expect(mockCreateSession).toHaveBeenCalled();
    expect(mockRunAnalista).toHaveBeenCalled();
    expect(result.fase).toBe('analise');
    expect(result.status).toBe('aguardando_aprovacao');
  });
});

describe('approvePhase', () => {
  it('advances from analise to arquitetura', async () => {
    const session = { ...baseSession, status: 'aguardando_aprovacao', outputs: { ...baseSession.outputs, analista: { problema: 'x' } } };
    mockGetSession.mockResolvedValue(session);
    mockUpdateSession.mockResolvedValue({ ...session, fase: 'arquitetura', status: 'em_progresso' });
    mockRunArquiteto.mockResolvedValueOnce({ stack: [], estruturaDePastas: '', entidades: [], endpoints: [], diagramaERD: '' });
    mockUpdateSession.mockResolvedValue({ ...session, fase: 'arquitetura', status: 'aguardando_aprovacao' });

    const result = await approvePhase('sess-1');
    expect(result.fase).toBe('arquitetura');
  });

  it('runs qa and documentador in parallel for qa_docs phase', async () => {
    const session = {
      ...baseSession, fase: 'qa_docs', status: 'aguardando_aprovacao',
      outputs: { ...baseSession.outputs, desenvolvedor: { arquivos: [] }, arquiteto: { stack: [] } },
    };
    mockGetSession.mockResolvedValue(session);
    mockUpdateSession.mockResolvedValue({ ...session, fase: 'entrega', status: 'aguardando_aprovacao' });
    mockRunQA.mockResolvedValueOnce({ arquivos: [], cobertura: 80, aviso: null });
    mockRunDocumentador.mockResolvedValueOnce({ readme: '', architecture: '', decisions: '' });

    await approvePhase('sess-1');

    expect(mockRunQA).toHaveBeenCalled();
    expect(mockRunDocumentador).toHaveBeenCalled();
  });
});

describe('rejectPhase', () => {
  it('re-runs current phase agent with feedback', async () => {
    const session = { ...baseSession, status: 'aguardando_aprovacao' };
    mockGetSession.mockResolvedValue(session);
    mockRunAnalista.mockResolvedValueOnce({ problema: 'revised', requisitos: [], restricoes: [], stackSugerida: [], duvidas: [] });
    mockUpdateSession.mockResolvedValue({ ...session, status: 'aguardando_aprovacao' });

    await rejectPhase('sess-1', 'please add more detail');

    expect(mockRunAnalista).toHaveBeenCalledWith(
      expect.anything(),
      'please add more detail',
    );
  });

  it('throws when rejection count exceeds 3 for the same phase', async () => {
    const session = { ...baseSession, status: 'aguardando_aprovacao', rejeicoes: { analise: 3 } };
    mockGetSession.mockResolvedValue(session);

    await expect(rejectPhase('sess-1', 'again')).rejects.toThrow('Maximum rejections');
  });
});
