// src/agents/documentador.js
import { runAgentWithOutput } from '../claude/client.js';

const SYSTEM_PROMPT = `You are a technical writer. Given source code and architecture, write clear developer documentation.

Always call submit_docs with README, architecture doc, and decisions doc.`;

const SUBMIT_TOOL = {
  name: 'submit_docs',
  description: 'Submit generated documentation.',
  input_schema: {
    type: 'object',
    properties: {
      readme: { type: 'string', description: 'README.md content in Markdown' },
      architecture: { type: 'string', description: 'architecture.md content in Markdown' },
      decisions: { type: 'string', description: 'decisions.md content — ADR-style technical decisions' },
    },
    required: ['readme', 'architecture', 'decisions'],
  },
};

export async function runDocumentador(codigoGerado, arquiteturaAprovada) {
  const userMessage = `Architecture:\n${JSON.stringify(arquiteturaAprovada, null, 2)}\n\nSource files:\n${codigoGerado.arquivos.map(f => `### ${f.caminho}\n${f.conteudo}`).join('\n\n')}`;

  return runAgentWithOutput({
    system: SYSTEM_PROMPT,
    userMessage,
    tools: [SUBMIT_TOOL],
    toolHandlers: {},
    outputToolName: 'submit_docs',
  });
}
