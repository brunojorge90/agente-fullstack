// src/claude/client.js
import Anthropic from '@anthropic-ai/sdk';

const RETRY_DELAYS_MS = process.env.NODE_ENV === 'test' ? [0, 0, 0] : [1000, 2000, 4000];

export async function callClaude({ system, messages, tools = [], toolChoice }) {
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  let lastError;

  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
    try {
      const params = { model: 'claude-opus-4-6', max_tokens: 8192, system, messages };
      if (tools.length > 0) params.tools = tools;
      if (toolChoice) params.tool_choice = toolChoice;
      return await client.messages.create(params);
    } catch (err) {
      lastError = err;
      if (attempt < RETRY_DELAYS_MS.length) {
        await new Promise(r => setTimeout(r, RETRY_DELAYS_MS[attempt]));
      }
    }
  }
  throw lastError;
}

export async function runAgentWithOutput({ system, userMessage, tools, toolHandlers, outputToolName }) {
  const messages = [{ role: 'user', content: userMessage }];

  while (true) {
    const response = await callClaude({ system, messages, tools });
    messages.push({ role: 'assistant', content: response.content });

    const toolUseBlocks = response.content.filter(b => b.type === 'tool_use');

    const outputBlock = toolUseBlocks.find(b => b.name === outputToolName);
    if (outputBlock) return outputBlock.input;

    const toolResults = [];
    for (const block of toolUseBlocks) {
      if (toolHandlers[block.name]) {
        const result = await toolHandlers[block.name](block.input);
        toolResults.push({ type: 'tool_result', tool_use_id: block.id, content: JSON.stringify(result) });
      }
    }
    if (toolResults.length > 0) {
      messages.push({ role: 'user', content: toolResults });
    }

    if (response.stop_reason === 'end_turn') {
      throw new Error(`Agent did not call output tool: ${outputToolName}`);
    }
  }
}
