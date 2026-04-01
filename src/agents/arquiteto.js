// src/agents/arquiteto.js
import { runAgentWithOutput } from '../claude/client.js';

const SYSTEM_PROMPT = `You are a senior software architect. Given a problem analysis, design a complete, production-ready software architecture.

Always call the submit_architecture tool with your design. Be specific about file structure, entities, and API endpoints.`;

const SUBMIT_TOOL = {
  name: 'submit_architecture',
  description: 'Submit the complete architecture design.',
  input_schema: {
    type: 'object',
    properties: {
      stack: { type: 'array', items: { type: 'string' }, description: 'Final technology stack chosen' },
      estruturaDePastas: { type: 'string', description: 'Directory tree as a text diagram' },
      entidades: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            nome: { type: 'string' },
            campos: { type: 'array', items: { type: 'string' } },
          },
          required: ['nome', 'campos'],
        },
      },
      endpoints: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            metodo: { type: 'string' },
            rota: { type: 'string' },
            descricao: { type: 'string' },
          },
          required: ['metodo', 'rota', 'descricao'],
        },
      },
      diagramaERD: { type: 'string', description: 'Entity relationship diagram as text' },
    },
    required: ['stack', 'estruturaDePastas', 'entidades', 'endpoints', 'diagramaERD'],
  },
};

export async function runArquiteto(analiseAprovada, feedback) {
  let userMessage = `Problem analysis to architect:\n${JSON.stringify(analiseAprovada, null, 2)}`;
  if (feedback) {
    userMessage += `\n\nUser feedback on previous architecture:\n${feedback}`;
  }

  return runAgentWithOutput({
    system: SYSTEM_PROMPT,
    userMessage,
    tools: [SUBMIT_TOOL],
    toolHandlers: {},
    outputToolName: 'submit_architecture',
  });
}
