import { jest } from '@jest/globals';

const mockRunAgentWithOutput = jest.fn();
const mockValidateSyntax = jest.fn().mockResolvedValue({ valid: true });

jest.unstable_mockModule('../../../src/claude/client.js', () => ({
  runAgentWithOutput: mockRunAgentWithOutput,
}));
jest.unstable_mockModule('../../../src/tools/syntaxValidator.js', () => ({
  validateSyntax: mockValidateSyntax,
}));

const { runDesenvolvedor } = await import('../../../src/agents/desenvolvedor.js');

const arquiteturaAprovada = {
  stack: ['Node.js', 'Express'],
  estruturaDePastas: 'src/\n  index.js',
  entidades: [{ nome: 'Task', campos: ['id', 'title'] }],
  endpoints: [{ metodo: 'GET', rota: '/tasks', descricao: 'List' }],
  diagramaERD: 'Task(id, title)',
};

describe('runDesenvolvedor', () => {
  it('returns list of generated files', async () => {
    const expected = {
      arquivos: [
        { caminho: 'src/index.js', conteudo: 'import express from "express";', linguagem: 'js' },
      ],
    };
    mockRunAgentWithOutput.mockResolvedValueOnce(expected);

    const result = await runDesenvolvedor(arquiteturaAprovada, null);

    expect(result.arquivos).toHaveLength(1);
    expect(mockValidateSyntax).toHaveBeenCalledWith('import express from "express";', 'js');
  });

  it('retries generation for files with syntax errors', async () => {
    mockRunAgentWithOutput
      .mockResolvedValueOnce({ arquivos: [{ caminho: 'src/a.js', conteudo: '{{{bad', linguagem: 'js' }] })
      .mockResolvedValueOnce({ arquivos: [{ caminho: 'src/a.js', conteudo: 'const x = 1;', linguagem: 'js' }] });

    mockValidateSyntax
      .mockResolvedValueOnce({ valid: false, error: 'Unexpected token' })
      .mockResolvedValueOnce({ valid: true });

    const result = await runDesenvolvedor(arquiteturaAprovada, null);

    expect(result.arquivos[0].conteudo).toBe('const x = 1;');
    expect(mockRunAgentWithOutput).toHaveBeenCalledTimes(2);
  });
});
