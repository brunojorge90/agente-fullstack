import { runAgentWithOutput } from '../claude/client.js';
import { validateSyntax } from '../tools/syntaxValidator.js';

const SYSTEM_PROMPT = `You are a senior software developer. Given a software architecture design, generate complete, production-ready source code.

Generate ALL files needed for the project to run. Always call the submit_code tool with the complete list of files.`;

const SUBMIT_TOOL = {
  name: 'submit_code',
  description: 'Submit the complete generated source code.',
  input_schema: {
    type: 'object',
    properties: {
      arquivos: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            caminho: { type: 'string', description: 'Relative file path, e.g. src/index.js' },
            conteudo: { type: 'string', description: 'Complete file content' },
            linguagem: { type: 'string', description: 'Language extension: js, ts, py, go, etc.' },
          },
          required: ['caminho', 'conteudo', 'linguagem'],
        },
      },
    },
    required: ['arquivos'],
  },
};

const MAX_SYNTAX_RETRIES = 1;

export async function runDesenvolvedor(arquiteturaAprovada, feedback) {
  let userMessage = `Architecture to implement:\n${JSON.stringify(arquiteturaAprovada, null, 2)}`;
  if (feedback) {
    userMessage += `\n\nUser feedback on previous code:\n${feedback}`;
  }

  let result = await runAgentWithOutput({
    system: SYSTEM_PROMPT,
    userMessage,
    tools: [SUBMIT_TOOL],
    toolHandlers: {},
    outputToolName: 'submit_code',
  });

  // Validate syntax for each file; retry once if any file fails
  const invalids = [];
  for (const arquivo of result.arquivos) {
    const validation = await validateSyntax(arquivo.conteudo, arquivo.linguagem);
    if (!validation.valid) {
      invalids.push({ ...arquivo, syntaxError: validation.error });
    }
  }

  if (invalids.length > 0 && MAX_SYNTAX_RETRIES > 0) {
    const retryMessage = `${userMessage}\n\nSyntax errors found in previous generation:\n${invalids.map(f => `${f.caminho}: ${f.syntaxError}`).join('\n')}\n\nPlease regenerate all files with correct syntax.`;
    result = await runAgentWithOutput({
      system: SYSTEM_PROMPT,
      userMessage: retryMessage,
      tools: [SUBMIT_TOOL],
      toolHandlers: {},
      outputToolName: 'submit_code',
    });
  }

  return result;
}
