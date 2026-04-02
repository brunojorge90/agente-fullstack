// tests/unit/tools/syntaxValidator.test.js
import { validateSyntax } from '../../../src/tools/syntaxValidator.js';

describe('validateSyntax', () => {
  it('validates valid JavaScript', async () => {
    const result = await validateSyntax('const x = 1;', 'js');
    expect(result.valid).toBe(true);
  });

  it('detects invalid JavaScript', async () => {
    const result = await validateSyntax('const x = {{{', 'js');
    expect(result.valid).toBe(false);
    expect(result.error).toBeDefined();
  });

  it('returns valid:true for unsupported languages (no-op)', async () => {
    const result = await validateSyntax('print("hello")', 'py');
    expect(result.valid).toBe(true);
  });
});
