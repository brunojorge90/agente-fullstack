import { writeSessionOutput } from '../../../src/orchestrator/fileWriter.js';
import { readFile, stat } from 'fs/promises';
import { join } from 'path';
import { tmpdir } from 'os';
import { randomUUID } from 'crypto';

describe('writeSessionOutput', () => {
  it('writes src files, test files, and docs to output directory', async () => {
    const sessionId = randomUUID();
    const outputBase = join(tmpdir(), 'agente-test-output');

    const session = {
      sessionId,
      outputs: {
        desenvolvedor: {
          arquivos: [{ caminho: 'src/index.js', conteudo: 'const x = 1;', linguagem: 'js' }],
        },
        qa: {
          arquivos: [{ caminho: 'tests/index.test.js', conteudo: 'test("x", () => {})', linguagem: 'js' }],
          cobertura: 80,
          aviso: null,
        },
        documentador: {
          readme: '# My Project',
          architecture: '## Arch',
          decisions: '## Decisions',
        },
      },
      historico: [{ fase: 'analise', aprovadoEm: new Date().toISOString() }],
    };

    await writeSessionOutput(session, outputBase);

    const srcFile = await readFile(join(outputBase, sessionId, 'src', 'index.js'), 'utf-8');
    expect(srcFile).toBe('const x = 1;');

    const testFile = await readFile(join(outputBase, sessionId, 'tests', 'index.test.js'), 'utf-8');
    expect(testFile).toBe('test("x", () => {})');

    const readme = await readFile(join(outputBase, sessionId, 'docs', 'README.md'), 'utf-8');
    expect(readme).toBe('# My Project');

    const sessionJson = JSON.parse(await readFile(join(outputBase, sessionId, 'session.json'), 'utf-8'));
    expect(sessionJson.sessionId).toBe(sessionId);
  });
});
