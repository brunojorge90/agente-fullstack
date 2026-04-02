// tests/unit/agents/qa.test.js
import { jest } from '@jest/globals';

const mockRunAgentWithOutput = jest.fn();
jest.unstable_mockModule('../../../src/claude/client.js', () => ({
  runAgentWithOutput: mockRunAgentWithOutput,
}));

const { runQA } = await import('../../../src/agents/qa.js');

const codigoGerado = {
  arquivos: [{ caminho: 'src/index.js', conteudo: 'const x = 1;', linguagem: 'js' }],
};

describe('runQA', () => {
  it('returns test files and coverage estimate', async () => {
    const expected = {
      arquivos: [{ caminho: 'tests/index.test.js', conteudo: 'test("x is 1", () => expect(1).toBe(1));', linguagem: 'js' }],
      cobertura: 85,
      aviso: null,
    };
    mockRunAgentWithOutput.mockResolvedValueOnce(expected);

    const result = await runQA(codigoGerado);

    expect(result.arquivos).toHaveLength(1);
    expect(result.cobertura).toBe(85);
    expect(result.aviso).toBeNull();
    expect(mockRunAgentWithOutput).toHaveBeenCalledWith(expect.objectContaining({
      outputToolName: 'submit_tests',
    }));
  });

  it('sets aviso when estimated coverage is below 70%', async () => {
    mockRunAgentWithOutput.mockResolvedValueOnce({ arquivos: [], cobertura: 55, aviso: null });

    const result = await runQA(codigoGerado);
    expect(result.aviso).toContain('70%');
  });
});
