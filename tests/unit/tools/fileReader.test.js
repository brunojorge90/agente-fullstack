// tests/unit/tools/fileReader.test.js
import { readTextFile, cloneRepo } from '../../../src/tools/fileReader.js';
import { writeFile, mkdir } from 'fs/promises';
import { join } from 'path';
import { tmpdir } from 'os';
import { randomUUID } from 'crypto';

describe('readTextFile', () => {
  it('reads text content from a file', async () => {
    const dir = join(tmpdir(), randomUUID());
    await mkdir(dir, { recursive: true });
    const filePath = join(dir, 'test.txt');
    await writeFile(filePath, 'hello world');

    const content = await readTextFile(filePath);
    expect(content).toBe('hello world');
  });

  it('throws with clear message when file not found', async () => {
    await expect(readTextFile('/nonexistent/file.txt')).rejects.toThrow('Cannot read file');
  });
});

describe('cloneRepo', () => {
  it('throws with clear message when repo is inaccessible', async () => {
    await expect(cloneRepo('https://github.com/this-does-not-exist-xyz/nope')).rejects.toThrow('Cannot access repository');
  }, 15000);
});
