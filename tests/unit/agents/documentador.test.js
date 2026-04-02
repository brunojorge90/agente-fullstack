// tests/unit/agents/documentador.test.js
import { jest } from '@jest/globals';

const mockRunAgentWithOutput = jest.fn();
jest.unstable_mockModule('../../../src/claude/client.js', () => ({
  runAgentWithOutput: mockRunAgentWithOutput,
}));

const { runDocumentador } = await import('../../../src/agents/documentador.js');

describe('runDocumentador', () => {
  it('returns readme, architecture, and decisions docs', async () => {
    const expected = {
      readme: '# Project\n...',
      architecture: '## Architecture\n...',
      decisions: '## Decisions\n...',
    };
    mockRunAgentWithOutput.mockResolvedValueOnce(expected);

    const result = await runDocumentador(
      { arquivos: [{ caminho: 'src/index.js', conteudo: 'const x = 1;', linguagem: 'js' }] },
      { stack: ['Node.js'] }
    );

    expect(result.readme).toContain('# Project');
    const call = mockRunAgentWithOutput.mock.calls[0][0];
    expect(call.userMessage).toContain('src/index.js');
    expect(mockRunAgentWithOutput).toHaveBeenCalledWith(expect.objectContaining({
      outputToolName: 'submit_docs',
    }));
  });
});
