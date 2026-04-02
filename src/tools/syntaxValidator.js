// src/tools/syntaxValidator.js
// Uses Node's built-in vm module to parse JS — no external dependency needed.
import vm from 'vm';

// Note: 'ts', 'tsx', 'jsx' are included but only validated as plain JS.
// TypeScript-specific syntax (interface, type aliases, decorators) will fail.
// This is intentional — we validate what Node can parse.
const JS_EXTENSIONS = new Set(['js', 'mjs', 'cjs', 'ts', 'jsx', 'tsx']);

export function validateSyntax(code, language) {
  const ext = language?.toLowerCase().replace('.', '');

  if (!JS_EXTENSIONS.has(ext)) {
    // No validator available for this language — pass through
    return { valid: true };
  }

  try {
    new vm.Script(code);
    return { valid: true };
  } catch (err) {
    return { valid: false, error: err.message };
  }
}
