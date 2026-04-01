// tests/unit/claude/client.test.js
import { jest } from '@jest/globals';

// Mock the Anthropic SDK before importing client
const mockCreate = jest.fn();
jest.unstable_mockModule('@anthropic-ai/sdk', () => ({
  default: jest.fn().mockImplementation(() => ({
    messages: { create: mockCreate },
  })),
}));

const { callClaude, runAgentWithOutput } = await import('../../../src/claude/client.js');

describe('callClaude', () => {
  let setTimeoutSpy;
  beforeEach(() => {
    mockCreate.mockReset();
    // make retry delays instant so tests run fast without fake timer context issues
    setTimeoutSpy = jest.spyOn(global, 'setTimeout').mockImplementation((fn) => { fn(); return 0; });
  });
  afterEach(() => setTimeoutSpy.mockRestore());

  it('calls messages.create with correct params', async () => {
    mockCreate.mockResolvedValueOnce({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'ok' }] });

    const result = await callClaude({
      system: 'You are helpful.',
      messages: [{ role: 'user', content: 'hello' }],
    });

    expect(mockCreate).toHaveBeenCalledWith(expect.objectContaining({
      model: 'claude-opus-4-6',
      max_tokens: 8192,
      system: 'You are helpful.',
    }));
    expect(result.stop_reason).toBe('end_turn');
  });

  it('retries on failure up to 3 times', async () => {
    mockCreate
      .mockRejectedValueOnce(new Error('network error'))
      .mockRejectedValueOnce(new Error('network error'))
      .mockResolvedValueOnce({ stop_reason: 'end_turn', content: [] });

    const result = await callClaude({ system: 's', messages: [] });

    expect(mockCreate).toHaveBeenCalledTimes(3);
    expect(result.stop_reason).toBe('end_turn');
  });

  it('throws after 3 failed attempts', async () => {
    mockCreate
      .mockRejectedValueOnce(new Error('persistent error'))
      .mockRejectedValueOnce(new Error('persistent error'))
      .mockRejectedValueOnce(new Error('persistent error'))
      .mockRejectedValueOnce(new Error('persistent error'));

    await expect(callClaude({ system: 's', messages: [] })).rejects.toThrow('persistent error');
    expect(mockCreate).toHaveBeenCalledTimes(4); // initial + 3 retries
  });
});

describe('runAgentWithOutput', () => {
  beforeEach(() => mockCreate.mockReset());

  it('returns input of the named output tool when called', async () => {
    mockCreate.mockResolvedValueOnce({
      stop_reason: 'tool_use',
      content: [{
        type: 'tool_use',
        id: 'tu_1',
        name: 'submit_result',
        input: { foo: 'bar' },
      }],
    });

    const result = await runAgentWithOutput({
      system: 's',
      userMessage: 'analyze this',
      tools: [{ name: 'submit_result', description: 'd', input_schema: { type: 'object', properties: { foo: { type: 'string' } }, required: ['foo'] } }],
      toolHandlers: {},
      outputToolName: 'submit_result',
    });

    expect(result).toEqual({ foo: 'bar' });
  });

  it('handles intermediate tool calls before output tool', async () => {
    mockCreate
      .mockResolvedValueOnce({
        stop_reason: 'tool_use',
        content: [{ type: 'tool_use', id: 'tu_1', name: 'read_file', input: { path: 'foo.txt' } }],
      })
      .mockResolvedValueOnce({
        stop_reason: 'tool_use',
        content: [{ type: 'tool_use', id: 'tu_2', name: 'submit_result', input: { result: 'done' } }],
      });

    const readFile = jest.fn().mockResolvedValue('file contents');

    const result = await runAgentWithOutput({
      system: 's',
      userMessage: 'go',
      tools: [],
      toolHandlers: { read_file: readFile },
      outputToolName: 'submit_result',
    });

    expect(readFile).toHaveBeenCalledWith({ path: 'foo.txt' });
    expect(result).toEqual({ result: 'done' });
  });
});
