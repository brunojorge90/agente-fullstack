// src/tools/fileReader.js
import { readFile, rm } from 'fs/promises';
import { join } from 'path';
import { tmpdir } from 'os';
import { randomUUID } from 'crypto';
import simpleGit from 'simple-git';

export async function readTextFile(filePath) {
  try {
    return await readFile(filePath, 'utf-8');
  } catch (err) {
    throw new Error(`Cannot read file at ${filePath}: ${err.message}`);
  }
}

export async function cloneRepo(repoUrl) {
  const destDir = join(tmpdir(), `agente-repo-${randomUUID()}`);
  try {
    await simpleGit().clone(repoUrl, destDir, ['--depth', '1']);
    return destDir;
  } catch (err) {
    try {
      await rm(destDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors
    }
    throw new Error(`Cannot access repository ${repoUrl}: ${err.message}`);
  }
}
