// tests/integration/flow.test.js
// Run with: ANTHROPIC_API_KEY=sk-ant-... RUN_INTEGRATION=true node node_modules/jest/bin/jest.js tests/integration/flow.test.js
import { startSession, approvePhase } from '../../src/orchestrator/orchestrator.js';

const SKIP = !process.env.ANTHROPIC_API_KEY || !process.env.RUN_INTEGRATION;

const describeIf = SKIP ? describe.skip : describe;

describeIf('Full session flow (real Claude + real Redis)', () => {
  it('completes analise phase and returns structured output', async () => {
    const session = await startSession({
      texto: 'Build a simple REST API for a todo list with Node.js and Express. Support CRUD operations for tasks.',
      arquivos: [],
      repo: null,
    });

    expect(session.status).toBe('aguardando_aprovacao');
    expect(session.fase).toBe('analise');
    expect(session.outputs.analista).toBeDefined();
    expect(session.outputs.analista.requisitos.length).toBeGreaterThan(0);
    expect(session.outputs.analista.stackSugerida).toContain('Node.js');
  }, 60000);

  it('advances to arquitetura after approval', async () => {
    const session = await startSession({
      texto: 'A simple todo list REST API with Node.js, Express, and in-memory storage.',
      arquivos: [],
      repo: null,
    });

    const advanced = await approvePhase(session.sessionId);

    expect(advanced.fase).toBe('arquitetura');
    expect(advanced.status).toBe('aguardando_aprovacao');
    expect(advanced.outputs.arquiteto.endpoints.length).toBeGreaterThan(0);
  }, 120000);
});
