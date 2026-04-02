import { writeFile, mkdir } from 'fs/promises';
import { join, dirname } from 'path';

async function writeFileDeep(filePath, content) {
  await mkdir(dirname(filePath), { recursive: true });
  await writeFile(filePath, content, 'utf-8');
}

export async function writeSessionOutput(session, outputBase = process.env.OUTPUT_DIR || './output') {
  const sessionDir = join(outputBase, session.sessionId);
  const { desenvolvedor, qa, documentador } = session.outputs;

  // Write source files
  if (desenvolvedor?.arquivos) {
    for (const arquivo of desenvolvedor.arquivos) {
      await writeFileDeep(join(sessionDir, arquivo.caminho), arquivo.conteudo);
    }
  }

  // Write test files
  if (qa?.arquivos) {
    for (const arquivo of qa.arquivos) {
      await writeFileDeep(join(sessionDir, arquivo.caminho), arquivo.conteudo);
    }
  }

  // Write documentation
  if (documentador) {
    await writeFileDeep(join(sessionDir, 'docs', 'README.md'), documentador.readme || '');
    await writeFileDeep(join(sessionDir, 'docs', 'architecture.md'), documentador.architecture || '');
    await writeFileDeep(join(sessionDir, 'docs', 'decisions.md'), documentador.decisions || '');
  }

  // Write session history
  await writeFileDeep(join(sessionDir, 'session.json'), JSON.stringify(session, null, 2));
}
