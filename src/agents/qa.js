// src/agents/qa.js
import { runAgentWithOutput } from '../claude/client.js';

const SYSTEM_PROMPT = `You are a senior QA engineer. Given source code, write comprehensive unit and integration tests.

Estimate coverage percentage based on what you've written. Always call submit_tests when done.`;

const SUBMIT_TOOL = {
  name: 'submit_tests',
  description: 'Submit generated test files and coverage estimate.',
  input_schema: {
    type: 'object',
    properties: {
      arquivos: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            caminho: { type: 'string' },
            conteudo: { type: 'string' },
            linguagem: { type: 'string' },
          },
          required: ['caminho', 'conteudo', 'linguagem'],
        },
      },
      cobertura: { type: 'number', description: 'Estimated coverage percentage (0-100)' },
      aviso: { type: ['string', 'null'], description: 'Warning message if coverage is low, otherwise null' },
    },
    required: ['arquivos', 'cobertura', 'aviso'],
  },
};

const COVERAGE_THRESHOLD = 70;

export async function runQA(codigoGerado) {
  const userMessage = `Source code to write tests for:\n${JSON.stringify(codigoGerado, null, 2)}`;

  const result = await runAgentWithOutput({
    system: SYSTEM_PROMPT,
    userMessage,
    tools: [SUBMIT_TOOL],
    toolHandlers: {},
    outputToolName: 'submit_tests',
  });

  if (result.cobertura < COVERAGE_THRESHOLD) {
    result.aviso = `Atenção: cobertura estimada de ${result.cobertura}% está abaixo do mínimo de ${COVERAGE_THRESHOLD}%. Considere aprovar mesmo assim ou solicitar mais testes.`;
  }

  return result;
}
