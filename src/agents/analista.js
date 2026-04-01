// src/agents/analista.js
import { runAgentWithOutput } from '../claude/client.js';

const SYSTEM_PROMPT = `You are a senior software analyst. Your job is to deeply understand a software problem description and extract structured requirements.

Always call the submit_analysis tool with your findings. Be precise and thorough.`;

const SUBMIT_TOOL = {
  name: 'submit_analysis',
  description: 'Submit your final structured analysis of the problem.',
  input_schema: {
    type: 'object',
    properties: {
      problema: { type: 'string', description: 'Clear one-paragraph description of the problem being solved' },
      requisitos: { type: 'array', items: { type: 'string' }, description: 'List of functional requirements' },
      restricoes: { type: 'array', items: { type: 'string' }, description: 'Technical constraints and non-functional requirements' },
      stackSugerida: { type: 'array', items: { type: 'string' }, description: 'Recommended technology stack' },
      duvidas: { type: 'array', items: { type: 'string' }, description: 'Open questions that need clarification' },
    },
    required: ['problema', 'requisitos', 'restricoes', 'stackSugerida', 'duvidas'],
  },
};

export async function runAnalista(input, feedback) {
  let userMessage = `Problem description:\n${input.texto}`;
  if (input.arquivos?.length > 0) {
    userMessage += `\n\nAttached files: ${input.arquivos.map(f => f.name).join(', ')}`;
  }
  if (input.repo) {
    userMessage += `\n\nRepository: ${input.repo}`;
  }
  if (feedback) {
    userMessage += `\n\nUser feedback on previous analysis:\n${feedback}`;
  }

  return runAgentWithOutput({
    system: SYSTEM_PROMPT,
    userMessage,
    tools: [SUBMIT_TOOL],
    toolHandlers: {},
    outputToolName: 'submit_analysis',
  });
}
