// tests/unit/agents/analista.test.js
import { jest } from '@jest/globals';

const mockRunAgentWithOutput = jest.fn();
jest.unstable_mockModule('../../../src/claude/client.js', () => ({
  runAgentWithOutput: mockRunAgentWithOutput,
}));

const { runAnalista } = await import('../../../src/agents/analista.js');

describe('runAnalista', () => {
  beforeEach(() => {
    mockRunAgentWithOutput.mockClear();
  });

  it('returns structured analysis from Claude', async () => {
    const expected = {
      problema: 'Build a REST API for task management',
      requisitos: ['CRUD for tasks', 'authentication'],
      restricoes: ['must use Node.js'],
      stackSugerida: ['Node.js', 'Express', 'PostgreSQL'],
      duvidas: [],
    };
    mockRunAgentWithOutput.mockResolvedValueOnce(expected);

    const result = await runAnalista({
      texto: 'I need a task management API',
      arquivos: [],
      repo: null,
    }, null);

    expect(result).toEqual(expected);
    expect(mockRunAgentWithOutput).toHaveBeenCalledWith(expect.objectContaining({
      outputToolName: 'submit_analysis',
    }));
  });

  it('includes feedback in user message when provided', async () => {
    mockRunAgentWithOutput.mockResolvedValueOnce({ problema: 'x', requisitos: [], restricoes: [], stackSugerida: [], duvidas: [] });

    await runAnalista({ texto: 'build API', arquivos: [], repo: null }, 'please also add auth');

    const call = mockRunAgentWithOutput.mock.calls[0][0];
    expect(call.userMessage).toContain('please also add auth');
  });
});
