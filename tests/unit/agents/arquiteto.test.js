// tests/unit/agents/arquiteto.test.js
import { jest } from '@jest/globals';

const mockRunAgentWithOutput = jest.fn();
jest.unstable_mockModule('../../../src/claude/client.js', () => ({
  runAgentWithOutput: mockRunAgentWithOutput,
}));

const { runArquiteto } = await import('../../../src/agents/arquiteto.js');

describe('runArquiteto', () => {
  const analiseAprovada = {
    problema: 'Task management REST API',
    requisitos: ['CRUD tasks', 'auth'],
    restricoes: ['Node.js'],
    stackSugerida: ['Node.js', 'Express', 'PostgreSQL'],
    duvidas: [],
  };

  it('returns structured architecture from Claude', async () => {
    const expected = {
      stack: ['Node.js', 'Express', 'PostgreSQL', 'JWT'],
      estruturaDePastas: 'src/\n  routes/\n  models/',
      entidades: [{ nome: 'Task', campos: ['id', 'title', 'done'] }],
      endpoints: [{ metodo: 'GET', rota: '/tasks', descricao: 'List tasks' }],
      diagramaERD: 'Task(id, title, done, userId)',
    };
    mockRunAgentWithOutput.mockResolvedValueOnce(expected);

    const result = await runArquiteto(analiseAprovada, null);

    expect(result).toEqual(expected);
    expect(mockRunAgentWithOutput).toHaveBeenCalledWith(expect.objectContaining({
      outputToolName: 'submit_architecture',
    }));
  });

  it('includes feedback in user message when provided', async () => {
    mockRunAgentWithOutput.mockResolvedValueOnce({ stack: [], estruturaDePastas: '', entidades: [], endpoints: [], diagramaERD: '' });

    await runArquiteto(analiseAprovada, 'use MongoDB instead of PostgreSQL');

    const call = mockRunAgentWithOutput.mock.calls[0][0];
    expect(call.userMessage).toContain('use MongoDB instead of PostgreSQL');
  });
});
