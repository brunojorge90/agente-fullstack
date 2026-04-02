# Agente Fullstack — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a pipeline of specialized AI agents (Analista → Arquiteto → Desenvolvedor → QA + Documentador) that takes a problem description and delivers code + tests + docs, with mandatory user approval checkpoints between each phase.

**Architecture:** Five specialized agents are orchestrated by a central Orchestrator that manages session state in Redis. Each phase completes before the next starts. QA and Documentador run in parallel. The system is exposed via API REST, CLI, and a minimal React chat UI — all sharing the same Orchestrator core.

**Tech Stack:** Node.js (ES Modules), Express 4, Redis (ioredis), Anthropic SDK (`@anthropic-ai/sdk`), Jest, Supertest, React 18 (Vite), Playwright (E2E)

---

## File Map

```
agente-fullstack/
├── src/
│   ├── claude/
│   │   └── client.js            ← Anthropic SDK wrapper: callClaude(), runAgentWithOutput()
│   ├── agents/
│   │   ├── analista.js          ← Understands problem → { problema, requisitos, restricoes, stackSugerida, duvidas }
│   │   ├── arquiteto.js         ← Designs architecture → { stack, estruturaDePastas, entidades, endpoints, diagramaERD }
│   │   ├── desenvolvedor.js     ← Generates code files → { arquivos: [{ caminho, conteudo }] }
│   │   ├── qa.js                ← Generates tests → { arquivos: [{ caminho, conteudo }], cobertura }
│   │   └── documentador.js      ← Generates docs → { readme, architecture, decisions }
│   ├── orchestrator/
│   │   ├── session.js           ← Redis CRUD: createSession, getSession, updateSession
│   │   ├── orchestrator.js      ← Phase flow: startPhase, approvePhase, rejectPhase
│   │   └── fileWriter.js        ← Writes /output/{sessionId}/ from session outputs
│   ├── tools/
│   │   ├── fileReader.js        ← Read uploaded files / clone git repo to temp dir
│   │   └── syntaxValidator.js   ← Validate generated code (language-specific parsers)
│   └── interfaces/
│       ├── api/
│       │   ├── server.js        ← Express app factory (for testability)
│       │   └── routes.js        ← POST /sessions, GET /sessions/:id, POST /sessions/:id/start|approve|reject
│       └── cli/
│           └── index.js         ← Interactive CLI (readline loop calling API)
├── web/                         ← React chat UI (separate Vite package)
│   ├── src/
│   │   ├── main.jsx
│   │   ├── App.jsx
│   │   └── components/Chat.jsx
│   ├── index.html
│   └── package.json
├── tests/
│   ├── unit/
│   │   ├── claude/client.test.js
│   │   ├── agents/analista.test.js
│   │   ├── agents/arquiteto.test.js
│   │   ├── agents/desenvolvedor.test.js
│   │   ├── agents/qa.test.js
│   │   ├── agents/documentador.test.js
│   │   ├── orchestrator/session.test.js
│   │   ├── orchestrator/orchestrator.test.js
│   │   └── orchestrator/fileWriter.test.js
│   └── integration/
│       ├── api.test.js          ← Supertest against real Express + mocked Orchestrator
│       └── flow.test.js         ← Full session flow with real Redis + real Claude API
├── output/                      ← Generated projects (gitignored)
├── index.js                     ← Entry point: starts Express + serves web UI static files
├── package.json
├── jest.config.js
└── .env.example
```

---

## Task 1: Project Setup

**Files:**
- Create: `package.json`
- Create: `jest.config.js`
- Create: `.env.example`
- Create: `index.js`
- Create: `.gitignore`

- [ ] **Step 1: Initialize package.json**

```json
{
  "name": "agente-fullstack",
  "version": "0.1.0",
  "type": "module",
  "main": "index.js",
  "bin": {
    "agente": "./src/interfaces/cli/index.js"
  },
  "scripts": {
    "start": "node index.js",
    "dev": "node --watch index.js",
    "test": "node --experimental-vm-modules node_modules/.bin/jest",
    "test:unit": "node --experimental-vm-modules node_modules/.bin/jest tests/unit",
    "test:integration": "node --experimental-vm-modules node_modules/.bin/jest tests/integration"
  },
  "dependencies": {
    "@anthropic-ai/sdk": "^0.36.3",
    "express": "^4.21.2",
    "ioredis": "^5.4.2",
    "multer": "^1.4.5-lts.1",
    "simple-git": "^3.27.0",
    "uuid": "^11.1.0"
  },
  "devDependencies": {
    "jest": "^29.7.0",
    "supertest": "^7.0.0"
  }
}
```

- [ ] **Step 2: Create jest.config.js**

```javascript
// jest.config.js
export default {
  transform: {},
  testEnvironment: 'node',
  testMatch: ['**/tests/**/*.test.js'],
  moduleNameMapper: {
    '^(\\.{1,2}/.*)\\.js$': '$1',
  },
};
```

- [ ] **Step 3: Create .env.example**

```
ANTHROPIC_API_KEY=sk-ant-...
REDIS_URL=redis://localhost:6379
PORT=3000
OUTPUT_DIR=./output
```

- [ ] **Step 4: Create .gitignore**

```
node_modules/
output/
.env
web/node_modules/
web/dist/
```

- [ ] **Step 5: Create placeholder index.js**

```javascript
// index.js
import { createServer } from './src/interfaces/api/server.js';

const PORT = process.env.PORT || 3000;
const app = createServer();

app.listen(PORT, () => {
  console.log(`Agente Fullstack running on http://localhost:${PORT}`);
});
```

- [ ] **Step 6: Create folder structure**

```bash
mkdir -p src/claude src/agents src/orchestrator src/tools src/interfaces/api src/interfaces/cli tests/unit/claude tests/unit/agents tests/unit/orchestrator tests/integration output web/src/components
```

- [ ] **Step 7: Install dependencies**

```bash
npm install
```

Expected: `node_modules/` created, no errors.

- [ ] **Step 8: Commit**

```bash
git init
git add package.json jest.config.js .env.example .gitignore index.js
git commit -m "chore: setup inicial do projeto agente-fullstack"
```

---

## Task 2: Claude API Client

**Files:**
- Create: `tests/unit/claude/client.test.js`
- Create: `src/claude/client.js`

- [ ] **Step 1: Write failing tests**

```javascript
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
  beforeEach(() => mockCreate.mockReset());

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
    mockCreate.mockRejectedValue(new Error('persistent error'));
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
```

- [ ] **Step 2: Run tests — expect FAIL**

```bash
npm test -- tests/unit/claude/client.test.js
```

Expected: `Cannot find module '../../../src/claude/client.js'`

- [ ] **Step 3: Implement Claude client**

```javascript
// src/claude/client.js
import Anthropic from '@anthropic-ai/sdk';

const RETRY_DELAYS_MS = [1000, 2000, 4000];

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
```

- [ ] **Step 4: Run tests — expect PASS**

```bash
npm test -- tests/unit/claude/client.test.js
```

Expected: `3 passed`

- [ ] **Step 5: Commit**

```bash
git add src/claude/client.js tests/unit/claude/client.test.js
git commit -m "feat: claude client com retry exponencial e runAgentWithOutput"
```

---

## Task 3: Redis Session Manager

**Files:**
- Create: `tests/unit/orchestrator/session.test.js`
- Create: `src/orchestrator/session.js`

- [ ] **Step 1: Write failing tests**

```javascript
// tests/unit/orchestrator/session.test.js
import { jest } from '@jest/globals';

const mockSet = jest.fn().mockResolvedValue('OK');
const mockGet = jest.fn();
const mockDel = jest.fn().mockResolvedValue(1);

jest.unstable_mockModule('ioredis', () => ({
  default: jest.fn().mockImplementation(() => ({
    setex: mockSet,
    get: mockGet,
    del: mockDel,
  })),
}));

const { createSession, getSession, updateSession } = await import('../../../src/orchestrator/session.js');

describe('createSession', () => {
  beforeEach(() => { mockSet.mockReset(); mockSet.mockResolvedValue('OK'); });

  it('creates a session with analise as initial phase', async () => {
    const session = await createSession({ texto: 'build me an API', arquivos: [], repo: null });

    expect(session.fase).toBe('analise');
    expect(session.status).toBe('em_progresso');
    expect(session.sessionId).toMatch(/^[0-9a-f-]{36}$/);
    expect(mockSet).toHaveBeenCalledWith(
      expect.stringContaining('session:'),
      86400,
      expect.any(String),
    );
  });

  it('initializes outputs as null for all agents', async () => {
    const session = await createSession({ texto: 'build me an API', arquivos: [], repo: null });
    expect(session.outputs).toEqual({
      analista: null, arquiteto: null, desenvolvedor: null, qa: null, documentador: null,
    });
  });
});

describe('getSession', () => {
  it('returns parsed session when found', async () => {
    const stored = { sessionId: 'abc', fase: 'analise', status: 'em_progresso' };
    mockGet.mockResolvedValueOnce(JSON.stringify(stored));
    const session = await getSession('abc');
    expect(session).toEqual(stored);
  });

  it('returns null when session not found', async () => {
    mockGet.mockResolvedValueOnce(null);
    const session = await getSession('missing');
    expect(session).toBeNull();
  });
});

describe('updateSession', () => {
  it('merges updates into existing session', async () => {
    const existing = { sessionId: 'abc', fase: 'analise', status: 'em_progresso', outputs: { analista: null }, historico: [] };
    mockGet.mockResolvedValueOnce(JSON.stringify(existing));

    const updated = await updateSession('abc', { status: 'aguardando_aprovacao' });

    expect(updated.status).toBe('aguardando_aprovacao');
    expect(updated.fase).toBe('analise');
    expect(mockSet).toHaveBeenCalled();
  });

  it('throws when session not found', async () => {
    mockGet.mockResolvedValueOnce(null);
    await expect(updateSession('missing', {})).rejects.toThrow('Session not found: missing');
  });
});
```

- [ ] **Step 2: Run tests — expect FAIL**

```bash
npm test -- tests/unit/orchestrator/session.test.js
```

Expected: `Cannot find module '../../../src/orchestrator/session.js'`

- [ ] **Step 3: Implement session manager**

```javascript
// src/orchestrator/session.js
import Redis from 'ioredis';
import { randomUUID } from 'crypto';

const SESSION_TTL = 86400; // 24 hours

function getRedis() {
  return new Redis(process.env.REDIS_URL || 'redis://localhost:6379');
}

export async function createSession(input) {
  const redis = getRedis();
  const sessionId = randomUUID();
  const session = {
    sessionId,
    status: 'em_progresso',
    fase: 'analise',
    input,
    outputs: { analista: null, arquiteto: null, desenvolvedor: null, qa: null, documentador: null },
    historico: [],
    rejeicoes: {},
  };
  await redis.setex(`session:${sessionId}`, SESSION_TTL, JSON.stringify(session));
  redis.disconnect();
  return session;
}

export async function getSession(sessionId) {
  const redis = getRedis();
  const data = await redis.get(`session:${sessionId}`);
  redis.disconnect();
  if (!data) return null;
  return JSON.parse(data);
}

export async function updateSession(sessionId, updates) {
  const redis = getRedis();
  const data = await redis.get(`session:${sessionId}`);
  if (!data) {
    redis.disconnect();
    throw new Error(`Session not found: ${sessionId}`);
  }
  const session = { ...JSON.parse(data), ...updates };
  await redis.setex(`session:${sessionId}`, SESSION_TTL, JSON.stringify(session));
  redis.disconnect();
  return session;
}
```

- [ ] **Step 4: Run tests — expect PASS**

```bash
npm test -- tests/unit/orchestrator/session.test.js
```

Expected: `6 passed`

- [ ] **Step 5: Commit**

```bash
git add src/orchestrator/session.js tests/unit/orchestrator/session.test.js
git commit -m "feat: gerenciamento de sessão no Redis com TTL de 24h"
```

---

## Task 4: Agente Analista

**Files:**
- Create: `tests/unit/agents/analista.test.js`
- Create: `src/agents/analista.js`

- [ ] **Step 1: Write failing test**

```javascript
// tests/unit/agents/analista.test.js
import { jest } from '@jest/globals';

const mockRunAgentWithOutput = jest.fn();
jest.unstable_mockModule('../../../src/claude/client.js', () => ({
  runAgentWithOutput: mockRunAgentWithOutput,
}));

const { runAnalista } = await import('../../../src/agents/analista.js');

describe('runAnalista', () => {
  it('returns structured analysis from Claude', async () => {
    const expected = {
      problema: 'Build a REST API for task management',
      requisitos: ['CRUD for tasks', 'authentication'],
      restricoes: ['must use Node.js'],
      stackSugerida: ['Node.js', 'Express', 'PostgreSQL'],
      duvidas: [],
    };
    mockRunAgentWithOutput.mockResolvedValueOnce(expected);

    const result = await runAnalista({
      texto: 'I need a task management API',
      arquivos: [],
      repo: null,
    }, null);

    expect(result).toEqual(expected);
    expect(mockRunAgentWithOutput).toHaveBeenCalledWith(expect.objectContaining({
      outputToolName: 'submit_analysis',
    }));
  });

  it('includes feedback in user message when provided', async () => {
    mockRunAgentWithOutput.mockResolvedValueOnce({ problema: 'x', requisitos: [], restricoes: [], stackSugerida: [], duvidas: [] });

    await runAnalista({ texto: 'build API', arquivos: [], repo: null }, 'please also add auth');

    const call = mockRunAgentWithOutput.mock.calls[0][0];
    expect(call.userMessage).toContain('please also add auth');
  });
});
```

- [ ] **Step 2: Run tests — expect FAIL**

```bash
npm test -- tests/unit/agents/analista.test.js
```

Expected: `Cannot find module '../../../src/agents/analista.js'`

- [ ] **Step 3: Implement Agente Analista**

```javascript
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
```

- [ ] **Step 4: Run tests — expect PASS**

```bash
npm test -- tests/unit/agents/analista.test.js
```

Expected: `2 passed`

- [ ] **Step 5: Commit**

```bash
git add src/agents/analista.js tests/unit/agents/analista.test.js
git commit -m "feat: agente analista com output estruturado via tool use"
```

---

## Task 5: Agente Arquiteto

**Files:**
- Create: `tests/unit/agents/arquiteto.test.js`
- Create: `src/agents/arquiteto.js`

- [ ] **Step 1: Write failing test**

```javascript
// tests/unit/agents/arquiteto.test.js
import { jest } from '@jest/globals';

const mockRunAgentWithOutput = jest.fn();
jest.unstable_mockModule('../../../src/claude/client.js', () => ({
  runAgentWithOutput: mockRunAgentWithOutput,
}));

const { runArquiteto } = await import('../../../src/agents/arquiteto.js');

describe('runArquiteto', () => {
  const analiseAprovada = {
    problema: 'Task management REST API',
    requisitos: ['CRUD tasks', 'auth'],
    restricoes: ['Node.js'],
    stackSugerida: ['Node.js', 'Express', 'PostgreSQL'],
    duvidas: [],
  };

  it('returns structured architecture from Claude', async () => {
    const expected = {
      stack: ['Node.js', 'Express', 'PostgreSQL', 'JWT'],
      estruturaDePastas: 'src/\n  routes/\n  models/',
      entidades: [{ nome: 'Task', campos: ['id', 'title', 'done'] }],
      endpoints: [{ metodo: 'GET', rota: '/tasks', descricao: 'List tasks' }],
      diagramaERD: 'Task(id, title, done, userId)',
    };
    mockRunAgentWithOutput.mockResolvedValueOnce(expected);

    const result = await runArquiteto(analiseAprovada, null);

    expect(result).toEqual(expected);
    expect(mockRunAgentWithOutput).toHaveBeenCalledWith(expect.objectContaining({
      outputToolName: 'submit_architecture',
    }));
  });

  it('includes feedback in user message when provided', async () => {
    mockRunAgentWithOutput.mockResolvedValueOnce({ stack: [], estruturaDePastas: '', entidades: [], endpoints: [], diagramaERD: '' });

    await runArquiteto(analiseAprovada, 'use MongoDB instead of PostgreSQL');

    const call = mockRunAgentWithOutput.mock.calls[0][0];
    expect(call.userMessage).toContain('use MongoDB instead of PostgreSQL');
  });
});
```

- [ ] **Step 2: Run — expect FAIL**

```bash
npm test -- tests/unit/agents/arquiteto.test.js
```

- [ ] **Step 3: Implement Agente Arquiteto**

```javascript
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
```

- [ ] **Step 4: Run — expect PASS**

```bash
npm test -- tests/unit/agents/arquiteto.test.js
```

Expected: `2 passed`

- [ ] **Step 5: Commit**

```bash
git add src/agents/arquiteto.js tests/unit/agents/arquiteto.test.js
git commit -m "feat: agente arquiteto com design estruturado de arquitetura"
```

---

## Task 6: File Tools (Reader + Syntax Validator)

**Files:**
- Create: `tests/unit/tools/fileReader.test.js`
- Create: `src/tools/fileReader.js`
- Create: `tests/unit/tools/syntaxValidator.test.js`
- Create: `src/tools/syntaxValidator.js`

Also create the missing test directories:
```bash
mkdir -p tests/unit/tools
```

- [ ] **Step 1: Write failing tests for fileReader**

```javascript
// tests/unit/tools/fileReader.test.js
import { readTextFile, cloneRepo } from '../../../src/tools/fileReader.js';
import { writeFile, mkdir } from 'fs/promises';
import { join } from 'path';
import { tmpdir } from 'os';
import { randomUUID } from 'crypto';

describe('readTextFile', () => {
  it('reads text content from a file', async () => {
    const dir = join(tmpdir(), randomUUID());
    await mkdir(dir, { recursive: true });
    const filePath = join(dir, 'test.txt');
    await writeFile(filePath, 'hello world');

    const content = await readTextFile(filePath);
    expect(content).toBe('hello world');
  });

  it('throws with clear message when file not found', async () => {
    await expect(readTextFile('/nonexistent/file.txt')).rejects.toThrow('Cannot read file');
  });
});

describe('cloneRepo', () => {
  it('throws with clear message when repo is inaccessible', async () => {
    await expect(cloneRepo('https://github.com/this-does-not-exist-xyz/nope')).rejects.toThrow('Cannot access repository');
  });
});
```

- [ ] **Step 2: Write failing tests for syntaxValidator**

```javascript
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
```

- [ ] **Step 3: Run — expect FAIL**

```bash
npm test -- tests/unit/tools/
```

- [ ] **Step 4: Implement fileReader**

```javascript
// src/tools/fileReader.js
import { readFile } from 'fs/promises';
import { join } from 'path';
import { tmpdir } from 'os';
import { randomUUID } from 'crypto';
import simpleGit from 'simple-git';

export async function readTextFile(filePath) {
  try {
    return await readFile(filePath, 'utf-8');
  } catch (err) {
    throw new Error(`Cannot read file at ${filePath}: ${err.message}`);
  }
}

export async function cloneRepo(repoUrl) {
  const destDir = join(tmpdir(), `agente-repo-${randomUUID()}`);
  try {
    await simpleGit().clone(repoUrl, destDir, ['--depth', '1']);
    return destDir;
  } catch (err) {
    throw new Error(`Cannot access repository ${repoUrl}: ${err.message}`);
  }
}
```

- [ ] **Step 5: Implement syntaxValidator**

```javascript
// src/tools/syntaxValidator.js
// Uses Node's built-in vm module to parse JS — no external dependency needed.
import vm from 'vm';

const JS_EXTENSIONS = new Set(['js', 'mjs', 'cjs', 'ts', 'jsx', 'tsx']);

export async function validateSyntax(code, language) {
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
```

- [ ] **Step 6: Run — expect PASS**

```bash
npm test -- tests/unit/tools/
```

Expected: `5 passed` (cloneRepo test may vary based on network — mock it if needed in CI)

- [ ] **Step 7: Commit**

```bash
git add src/tools/fileReader.js src/tools/syntaxValidator.js tests/unit/tools/
git commit -m "feat: ferramentas de leitura de arquivo e validação de sintaxe"
```

---

## Task 7: Agente Desenvolvedor

**Files:**
- Create: `tests/unit/agents/desenvolvedor.test.js`
- Create: `src/agents/desenvolvedor.js`

- [ ] **Step 1: Write failing test**

```javascript
// tests/unit/agents/desenvolvedor.test.js
import { jest } from '@jest/globals';

const mockRunAgentWithOutput = jest.fn();
const mockValidateSyntax = jest.fn().mockResolvedValue({ valid: true });

jest.unstable_mockModule('../../../src/claude/client.js', () => ({
  runAgentWithOutput: mockRunAgentWithOutput,
}));
jest.unstable_mockModule('../../../src/tools/syntaxValidator.js', () => ({
  validateSyntax: mockValidateSyntax,
}));

const { runDesenvolvedor } = await import('../../../src/agents/desenvolvedor.js');

const arquiteturaAprovada = {
  stack: ['Node.js', 'Express'],
  estruturaDePastas: 'src/\n  index.js',
  entidades: [{ nome: 'Task', campos: ['id', 'title'] }],
  endpoints: [{ metodo: 'GET', rota: '/tasks', descricao: 'List' }],
  diagramaERD: 'Task(id, title)',
};

describe('runDesenvolvedor', () => {
  it('returns list of generated files', async () => {
    const expected = {
      arquivos: [
        { caminho: 'src/index.js', conteudo: 'import express from "express";', linguagem: 'js' },
      ],
    };
    mockRunAgentWithOutput.mockResolvedValueOnce(expected);

    const result = await runDesenvolvedor(arquiteturaAprovada, null);

    expect(result.arquivos).toHaveLength(1);
    expect(mockValidateSyntax).toHaveBeenCalledWith('import express from "express";', 'js');
  });

  it('retries generation for files with syntax errors', async () => {
    mockRunAgentWithOutput
      .mockResolvedValueOnce({ arquivos: [{ caminho: 'src/a.js', conteudo: '{{{bad', linguagem: 'js' }] })
      .mockResolvedValueOnce({ arquivos: [{ caminho: 'src/a.js', conteudo: 'const x = 1;', linguagem: 'js' }] });

    mockValidateSyntax
      .mockResolvedValueOnce({ valid: false, error: 'Unexpected token' })
      .mockResolvedValueOnce({ valid: true });

    const result = await runDesenvolvedor(arquiteturaAprovada, null);

    expect(result.arquivos[0].conteudo).toBe('const x = 1;');
    expect(mockRunAgentWithOutput).toHaveBeenCalledTimes(2);
  });
});
```

- [ ] **Step 2: Run — expect FAIL**

```bash
npm test -- tests/unit/agents/desenvolvedor.test.js
```

- [ ] **Step 3: Implement Agente Desenvolvedor**

```javascript
// src/agents/desenvolvedor.js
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
```

- [ ] **Step 4: Run — expect PASS**

```bash
npm test -- tests/unit/agents/desenvolvedor.test.js
```

Expected: `2 passed`

- [ ] **Step 5: Commit**

```bash
git add src/agents/desenvolvedor.js tests/unit/agents/desenvolvedor.test.js
git commit -m "feat: agente desenvolvedor com validação de sintaxe e retry automático"
```

---

## Task 8: Agentes QA + Documentador

**Files:**
- Create: `tests/unit/agents/qa.test.js`
- Create: `src/agents/qa.js`
- Create: `tests/unit/agents/documentador.test.js`
- Create: `src/agents/documentador.js`

- [ ] **Step 1: Write failing tests for QA agent**

```javascript
// tests/unit/agents/qa.test.js
import { jest } from '@jest/globals';

const mockRunAgentWithOutput = jest.fn();
jest.unstable_mockModule('../../../src/claude/client.js', () => ({
  runAgentWithOutput: mockRunAgentWithOutput,
}));

const { runQA } = await import('../../../src/agents/qa.js');

const codigoGerado = {
  arquivos: [{ caminho: 'src/index.js', conteudo: 'const x = 1;', linguagem: 'js' }],
};

describe('runQA', () => {
  it('returns test files and coverage estimate', async () => {
    const expected = {
      arquivos: [{ caminho: 'tests/index.test.js', conteudo: 'test("x is 1", () => expect(1).toBe(1));', linguagem: 'js' }],
      cobertura: 85,
      aviso: null,
    };
    mockRunAgentWithOutput.mockResolvedValueOnce(expected);

    const result = await runQA(codigoGerado);

    expect(result.arquivos).toHaveLength(1);
    expect(result.cobertura).toBe(85);
    expect(mockRunAgentWithOutput).toHaveBeenCalledWith(expect.objectContaining({
      outputToolName: 'submit_tests',
    }));
  });

  it('sets aviso when estimated coverage is below 70%', async () => {
    mockRunAgentWithOutput.mockResolvedValueOnce({ arquivos: [], cobertura: 55, aviso: null });

    const result = await runQA(codigoGerado);
    expect(result.aviso).toContain('70%');
  });
});
```

- [ ] **Step 2: Write failing tests for Documentador**

```javascript
// tests/unit/agents/documentador.test.js
import { jest } from '@jest/globals';

const mockRunAgentWithOutput = jest.fn();
jest.unstable_mockModule('../../../src/claude/client.js', () => ({
  runAgentWithOutput: mockRunAgentWithOutput,
}));

const { runDocumentador } = await import('../../../src/agents/documentador.js');

describe('runDocumentador', () => {
  it('returns readme, architecture, and decisions docs', async () => {
    const expected = {
      readme: '# Project\n...',
      architecture: '## Architecture\n...',
      decisions: '## Decisions\n...',
    };
    mockRunAgentWithOutput.mockResolvedValueOnce(expected);

    const result = await runDocumentador({ arquivos: [] }, { stack: ['Node.js'] });

    expect(result.readme).toContain('# Project');
    expect(mockRunAgentWithOutput).toHaveBeenCalledWith(expect.objectContaining({
      outputToolName: 'submit_docs',
    }));
  });
});
```

- [ ] **Step 3: Run — expect FAIL**

```bash
npm test -- tests/unit/agents/qa.test.js tests/unit/agents/documentador.test.js
```

- [ ] **Step 4: Implement QA agent**

```javascript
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
```

- [ ] **Step 5: Implement Documentador agent**

```javascript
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
```

- [ ] **Step 6: Run — expect PASS**

```bash
npm test -- tests/unit/agents/qa.test.js tests/unit/agents/documentador.test.js
```

Expected: `3 passed`

- [ ] **Step 7: Commit**

```bash
git add src/agents/qa.js src/agents/documentador.js tests/unit/agents/qa.test.js tests/unit/agents/documentador.test.js
git commit -m "feat: agentes QA e documentador com outputs estruturados"
```

---

## Task 9: File Writer

**Files:**
- Create: `tests/unit/orchestrator/fileWriter.test.js`
- Create: `src/orchestrator/fileWriter.js`

- [ ] **Step 1: Write failing test**

```javascript
// tests/unit/orchestrator/fileWriter.test.js
import { writeSessionOutput } from '../../../src/orchestrator/fileWriter.js';
import { readFile, stat } from 'fs/promises';
import { join } from 'path';
import { tmpdir } from 'os';
import { randomUUID } from 'crypto';

describe('writeSessionOutput', () => {
  it('writes src files, test files, and docs to output directory', async () => {
    const sessionId = randomUUID();
    const outputBase = join(tmpdir(), 'agente-test-output');

    const session = {
      sessionId,
      outputs: {
        desenvolvedor: {
          arquivos: [{ caminho: 'src/index.js', conteudo: 'const x = 1;', linguagem: 'js' }],
        },
        qa: {
          arquivos: [{ caminho: 'tests/index.test.js', conteudo: 'test("x", () => {})', linguagem: 'js' }],
          cobertura: 80,
          aviso: null,
        },
        documentador: {
          readme: '# My Project',
          architecture: '## Arch',
          decisions: '## Decisions',
        },
      },
      historico: [{ fase: 'analise', aprovadoEm: new Date().toISOString() }],
    };

    await writeSessionOutput(session, outputBase);

    const srcFile = await readFile(join(outputBase, sessionId, 'src', 'index.js'), 'utf-8');
    expect(srcFile).toBe('const x = 1;');

    const testFile = await readFile(join(outputBase, sessionId, 'tests', 'index.test.js'), 'utf-8');
    expect(testFile).toBe('test("x", () => {})');

    const readme = await readFile(join(outputBase, sessionId, 'docs', 'README.md'), 'utf-8');
    expect(readme).toBe('# My Project');

    const sessionJson = JSON.parse(await readFile(join(outputBase, sessionId, 'session.json'), 'utf-8'));
    expect(sessionJson.sessionId).toBe(sessionId);
  });
});
```

- [ ] **Step 2: Run — expect FAIL**

```bash
npm test -- tests/unit/orchestrator/fileWriter.test.js
```

- [ ] **Step 3: Implement File Writer**

```javascript
// src/orchestrator/fileWriter.js
import { writeFile, mkdir } from 'fs/promises';
import { join, dirname } from 'path';

async function writeFileDeep(filePath, content) {
  await mkdir(dirname(filePath), { recursive: true });
  await writeFile(filePath, content, 'utf-8');
}

export async function writeSessionOutput(session, outputBase = process.env.OUTPUT_DIR || './output') {
  const sessionDir = join(outputBase, session.sessionId);
  const { desenvolvedor, qa, documentador } = session.outputs;

  // Write source files
  if (desenvolvedor?.arquivos) {
    for (const arquivo of desenvolvedor.arquivos) {
      await writeFileDeep(join(sessionDir, arquivo.caminho), arquivo.conteudo);
    }
  }

  // Write test files
  if (qa?.arquivos) {
    for (const arquivo of qa.arquivos) {
      await writeFileDeep(join(sessionDir, arquivo.caminho), arquivo.conteudo);
    }
  }

  // Write documentation
  if (documentador) {
    await writeFileDeep(join(sessionDir, 'docs', 'README.md'), documentador.readme || '');
    await writeFileDeep(join(sessionDir, 'docs', 'architecture.md'), documentador.architecture || '');
    await writeFileDeep(join(sessionDir, 'docs', 'decisions.md'), documentador.decisions || '');
  }

  // Write session history
  await writeFileDeep(join(sessionDir, 'session.json'), JSON.stringify(session, null, 2));
}
```

- [ ] **Step 4: Run — expect PASS**

```bash
npm test -- tests/unit/orchestrator/fileWriter.test.js
```

Expected: `1 passed`

- [ ] **Step 5: Commit**

```bash
git add src/orchestrator/fileWriter.js tests/unit/orchestrator/fileWriter.test.js
git commit -m "feat: file writer que persiste outputs da sessão em /output/{sessionId}/"
```

---

## Task 10: Orquestrador

**Files:**
- Create: `tests/unit/orchestrator/orchestrator.test.js`
- Create: `src/orchestrator/orchestrator.js`

- [ ] **Step 1: Write failing test**

```javascript
// tests/unit/orchestrator/orchestrator.test.js
import { jest } from '@jest/globals';

const mockCreateSession = jest.fn();
const mockGetSession = jest.fn();
const mockUpdateSession = jest.fn();
const mockRunAnalista = jest.fn();
const mockRunArquiteto = jest.fn();
const mockRunDesenvolvedor = jest.fn();
const mockRunQA = jest.fn();
const mockRunDocumentador = jest.fn();
const mockWriteSessionOutput = jest.fn();

jest.unstable_mockModule('../../../src/orchestrator/session.js', () => ({
  createSession: mockCreateSession,
  getSession: mockGetSession,
  updateSession: mockUpdateSession,
}));
jest.unstable_mockModule('../../../src/agents/analista.js', () => ({ runAnalista: mockRunAnalista }));
jest.unstable_mockModule('../../../src/agents/arquiteto.js', () => ({ runArquiteto: mockRunArquiteto }));
jest.unstable_mockModule('../../../src/agents/desenvolvedor.js', () => ({ runDesenvolvedor: mockRunDesenvolvedor }));
jest.unstable_mockModule('../../../src/agents/qa.js', () => ({ runQA: mockRunQA }));
jest.unstable_mockModule('../../../src/agents/documentador.js', () => ({ runDocumentador: mockRunDocumentador }));
jest.unstable_mockModule('../../../src/orchestrator/fileWriter.js', () => ({ writeSessionOutput: mockWriteSessionOutput }));

const { startSession, startPhase, approvePhase, rejectPhase } = await import('../../../src/orchestrator/orchestrator.js');

const baseSession = {
  sessionId: 'sess-1',
  fase: 'analise',
  status: 'em_progresso',
  input: { texto: 'build API', arquivos: [], repo: null },
  outputs: { analista: null, arquiteto: null, desenvolvedor: null, qa: null, documentador: null },
  historico: [],
  rejeicoes: {},
};

beforeEach(() => {
  mockCreateSession.mockReset();
  mockGetSession.mockReset();
  mockUpdateSession.mockReset();
  mockRunAnalista.mockReset();
  mockRunArquiteto.mockReset();
  mockRunDesenvolvedor.mockReset();
  mockRunQA.mockReset();
  mockRunDocumentador.mockReset();
  mockWriteSessionOutput.mockReset();
});

describe('startSession', () => {
  it('creates session and runs analista', async () => {
    mockCreateSession.mockResolvedValueOnce(baseSession);
    mockRunAnalista.mockResolvedValueOnce({ problema: 'x', requisitos: [], restricoes: [], stackSugerida: [], duvidas: [] });
    mockUpdateSession.mockResolvedValue({ ...baseSession });

    const result = await startSession({ texto: 'build API', arquivos: [], repo: null });

    expect(mockCreateSession).toHaveBeenCalled();
    expect(mockRunAnalista).toHaveBeenCalled();
    expect(result.fase).toBe('analise');
    expect(result.status).toBe('aguardando_aprovacao');
  });
});

describe('approvePhase', () => {
  it('advances from analise to arquitetura', async () => {
    const session = { ...baseSession, status: 'aguardando_aprovacao', outputs: { ...baseSession.outputs, analista: { problema: 'x' } } };
    mockGetSession.mockResolvedValue(session);
    mockUpdateSession.mockResolvedValue({ ...session, fase: 'arquitetura', status: 'em_progresso' });
    mockRunArquiteto.mockResolvedValueOnce({ stack: [], estruturaDePastas: '', entidades: [], endpoints: [], diagramaERD: '' });
    mockUpdateSession.mockResolvedValue({ ...session, fase: 'arquitetura', status: 'aguardando_aprovacao' });

    const result = await approvePhase('sess-1');
    expect(result.fase).toBe('arquitetura');
  });

  it('runs qa and documentador in parallel for qa_docs phase', async () => {
    const session = {
      ...baseSession, fase: 'qa_docs', status: 'aguardando_aprovacao',
      outputs: { ...baseSession.outputs, desenvolvedor: { arquivos: [] }, arquiteto: { stack: [] } },
    };
    mockGetSession.mockResolvedValue(session);
    mockUpdateSession.mockResolvedValue({ ...session, fase: 'entrega', status: 'aguardando_aprovacao' });
    mockRunQA.mockResolvedValueOnce({ arquivos: [], cobertura: 80, aviso: null });
    mockRunDocumentador.mockResolvedValueOnce({ readme: '', architecture: '', decisions: '' });

    await approvePhase('sess-1');

    expect(mockRunQA).toHaveBeenCalled();
    expect(mockRunDocumentador).toHaveBeenCalled();
  });
});

describe('rejectPhase', () => {
  it('re-runs current phase agent with feedback', async () => {
    const session = { ...baseSession, status: 'aguardando_aprovacao' };
    mockGetSession.mockResolvedValue(session);
    mockRunAnalista.mockResolvedValueOnce({ problema: 'revised', requisitos: [], restricoes: [], stackSugerida: [], duvidas: [] });
    mockUpdateSession.mockResolvedValue({ ...session, status: 'aguardando_aprovacao' });

    await rejectPhase('sess-1', 'please add more detail');

    expect(mockRunAnalista).toHaveBeenCalledWith(
      expect.anything(),
      'please add more detail',
    );
  });

  it('throws when rejection count exceeds 3 for the same phase', async () => {
    const session = { ...baseSession, status: 'aguardando_aprovacao', rejeicoes: { analise: 3 } };
    mockGetSession.mockResolvedValue(session);

    await expect(rejectPhase('sess-1', 'again')).rejects.toThrow('Maximum rejections');
  });
});
```

- [ ] **Step 2: Run — expect FAIL**

```bash
npm test -- tests/unit/orchestrator/orchestrator.test.js
```

- [ ] **Step 3: Implement Orchestrator**

```javascript
// src/orchestrator/orchestrator.js
import { createSession, getSession, updateSession } from './session.js';
import { runAnalista } from '../agents/analista.js';
import { runArquiteto } from '../agents/arquiteto.js';
import { runDesenvolvedor } from '../agents/desenvolvedor.js';
import { runQA } from '../agents/qa.js';
import { runDocumentador } from '../agents/documentador.js';
import { writeSessionOutput } from './fileWriter.js';

const PHASES = ['analise', 'arquitetura', 'desenvolvimento', 'qa_docs', 'entrega'];
const MAX_REJECTIONS = 3;

async function runCurrentPhase(session, feedback = null) {
  const { fase, input, outputs } = session;

  switch (fase) {
    case 'analise':
      return { analista: await runAnalista(input, feedback) };

    case 'arquitetura':
      return { arquiteto: await runArquiteto(outputs.analista, feedback) };

    case 'desenvolvimento':
      return { desenvolvedor: await runDesenvolvedor(outputs.arquiteto, feedback) };

    case 'qa_docs': {
      const [qa, documentador] = await Promise.all([
        runQA(outputs.desenvolvedor),
        runDocumentador(outputs.desenvolvedor, outputs.arquiteto),
      ]);
      return { qa, documentador };
    }

    case 'entrega':
      await writeSessionOutput(session);
      return {};

    default:
      throw new Error(`Unknown phase: ${fase}`);
  }
}

export async function startSession(input) {
  const session = await createSession(input);
  const phaseOutputs = await runCurrentPhase(session);
  return updateSession(session.sessionId, {
    outputs: { ...session.outputs, ...phaseOutputs },
    status: 'aguardando_aprovacao',
  });
}

export async function approvePhase(sessionId) {
  const session = await getSession(sessionId);
  const phaseIndex = PHASES.indexOf(session.fase);
  const nextPhase = PHASES[phaseIndex + 1];

  const historico = [...session.historico, { fase: session.fase, aprovadoEm: new Date().toISOString() }];

  if (!nextPhase) {
    return updateSession(sessionId, { status: 'concluido', historico });
  }

  // Advance to next phase
  const advanced = await updateSession(sessionId, { fase: nextPhase, status: 'em_progresso', historico });

  // Run next phase
  const phaseOutputs = await runCurrentPhase(advanced);

  return updateSession(sessionId, {
    outputs: { ...advanced.outputs, ...phaseOutputs },
    status: nextPhase === 'entrega' ? 'concluido' : 'aguardando_aprovacao',
    fase: nextPhase,
  });
}

export async function rejectPhase(sessionId, feedback) {
  const session = await getSession(sessionId);
  const rejeicoes = { ...session.rejeicoes };
  rejeicoes[session.fase] = (rejeicoes[session.fase] || 0) + 1;

  if (rejeicoes[session.fase] > MAX_REJECTIONS) {
    throw new Error(`Maximum rejections (${MAX_REJECTIONS}) reached for phase: ${session.fase}`);
  }

  await updateSession(sessionId, { rejeicoes });
  const phaseOutputs = await runCurrentPhase(session, feedback);

  return updateSession(sessionId, {
    outputs: { ...session.outputs, ...phaseOutputs },
    status: 'aguardando_aprovacao',
  });
}
```

- [ ] **Step 4: Run — expect PASS**

```bash
npm test -- tests/unit/orchestrator/orchestrator.test.js
```

Expected: `5 passed`

- [ ] **Step 5: Commit**

```bash
git add src/orchestrator/orchestrator.js tests/unit/orchestrator/orchestrator.test.js
git commit -m "feat: orquestrador com fluxo de fases, checkpoints e limite de rejeições"
```

---

## Task 11: API REST

**Files:**
- Create: `src/interfaces/api/server.js`
- Create: `src/interfaces/api/routes.js`
- Create: `tests/integration/api.test.js`

- [ ] **Step 1: Write failing integration test**

```javascript
// tests/integration/api.test.js
import { jest } from '@jest/globals';
import request from 'supertest';

const mockStartSession = jest.fn();
const mockGetSession = jest.fn();
const mockApprovePhase = jest.fn();
const mockRejectPhase = jest.fn();

jest.unstable_mockModule('../../src/orchestrator/orchestrator.js', () => ({
  startSession: mockStartSession,
  approvePhase: mockApprovePhase,
  rejectPhase: mockRejectPhase,
}));
jest.unstable_mockModule('../../src/orchestrator/session.js', () => ({
  getSession: mockGetSession,
}));

const { createServer } = await import('../../src/interfaces/api/server.js');
const app = createServer();

describe('POST /sessions', () => {
  it('creates a session and returns it', async () => {
    const session = { sessionId: 'abc', fase: 'analise', status: 'aguardando_aprovacao' };
    mockStartSession.mockResolvedValueOnce(session);

    const res = await request(app)
      .post('/sessions')
      .send({ texto: 'build a task manager', arquivos: [], repo: null });

    expect(res.status).toBe(201);
    expect(res.body.sessionId).toBe('abc');
  });

  it('returns 400 when texto is missing', async () => {
    const res = await request(app).post('/sessions').send({});
    expect(res.status).toBe(400);
  });
});

describe('GET /sessions/:id', () => {
  it('returns session when found', async () => {
    mockGetSession.mockResolvedValueOnce({ sessionId: 'abc', fase: 'arquitetura' });
    const res = await request(app).get('/sessions/abc');
    expect(res.status).toBe(200);
    expect(res.body.fase).toBe('arquitetura');
  });

  it('returns 404 when session not found', async () => {
    mockGetSession.mockResolvedValueOnce(null);
    const res = await request(app).get('/sessions/missing');
    expect(res.status).toBe(404);
  });
});

describe('POST /sessions/:id/approve', () => {
  it('approves current phase', async () => {
    mockApprovePhase.mockResolvedValueOnce({ sessionId: 'abc', fase: 'arquitetura', status: 'aguardando_aprovacao' });
    const res = await request(app).post('/sessions/abc/approve');
    expect(res.status).toBe(200);
    expect(res.body.fase).toBe('arquitetura');
  });
});

describe('POST /sessions/:id/reject', () => {
  it('rejects with feedback', async () => {
    mockRejectPhase.mockResolvedValueOnce({ sessionId: 'abc', fase: 'analise', status: 'aguardando_aprovacao' });
    const res = await request(app).post('/sessions/abc/reject').send({ feedback: 'more detail please' });
    expect(res.status).toBe(200);
    expect(mockRejectPhase).toHaveBeenCalledWith('abc', 'more detail please');
  });

  it('returns 400 when feedback is missing', async () => {
    const res = await request(app).post('/sessions/abc/reject').send({});
    expect(res.status).toBe(400);
  });
});
```

- [ ] **Step 2: Run — expect FAIL**

```bash
npm test -- tests/integration/api.test.js
```

- [ ] **Step 3: Implement API server factory**

```javascript
// src/interfaces/api/server.js
import express from 'express';
import { router } from './routes.js';

export function createServer() {
  const app = express();
  app.use(express.json());
  app.use('/sessions', router);
  return app;
}
```

- [ ] **Step 4: Implement routes**

```javascript
// src/interfaces/api/routes.js
import { Router } from 'express';
import { startSession, approvePhase, rejectPhase } from '../../orchestrator/orchestrator.js';
import { getSession } from '../../orchestrator/session.js';

export const router = Router();

router.post('/', async (req, res) => {
  const { texto, arquivos = [], repo = null } = req.body;
  if (!texto) return res.status(400).json({ error: 'texto is required' });

  try {
    const session = await startSession({ texto, arquivos, repo });
    res.status(201).json(session);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', async (req, res) => {
  const session = await getSession(req.params.id);
  if (!session) return res.status(404).json({ error: 'Session not found' });
  res.json(session);
});

router.post('/:id/approve', async (req, res) => {
  try {
    const session = await approvePhase(req.params.id);
    res.json(session);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/:id/reject', async (req, res) => {
  const { feedback } = req.body;
  if (!feedback) return res.status(400).json({ error: 'feedback is required' });

  try {
    const session = await rejectPhase(req.params.id, feedback);
    res.json(session);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
```

- [ ] **Step 5: Run — expect PASS**

```bash
npm test -- tests/integration/api.test.js
```

Expected: `6 passed`

- [ ] **Step 6: Commit**

```bash
git add src/interfaces/api/ tests/integration/api.test.js
git commit -m "feat: API REST com endpoints de sessão, aprovação e rejeição"
```

---

## Task 12: CLI Interface

**Files:**
- Create: `src/interfaces/cli/index.js`

- [ ] **Step 1: Create CLI**

```javascript
#!/usr/bin/env node
// src/interfaces/cli/index.js
import readline from 'readline';

const BASE_URL = process.env.AGENTE_URL || 'http://localhost:3000';

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (q) => new Promise(resolve => rl.question(q, resolve));

async function api(method, path, body) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  return res.json();
}

function printSession(session) {
  console.log('\n--- Sessão:', session.sessionId, '---');
  console.log('Fase:', session.fase, '| Status:', session.status);
  if (session.outputs) {
    const currentOutput = session.outputs[session.fase === 'qa_docs' ? 'qa' : session.fase];
    if (currentOutput) console.log('\nOutput:\n', JSON.stringify(currentOutput, null, 2));
  }
  console.log('');
}

async function main() {
  const args = process.argv.slice(2);

  // agente init "problem description"
  if (args[0] === 'init') {
    const texto = args.slice(1).join(' ');
    if (!texto) {
      console.error('Usage: agente init "description of your project"');
      process.exit(1);
    }

    console.log('\nIniciando análise...\n');
    let session = await api('POST', '/sessions', { texto, arquivos: [], repo: null });
    printSession(session);

    while (session.status !== 'concluido') {
      const action = await ask('Aprovar? (s=sim / n=não, informe feedback): ');

      if (action.toLowerCase() === 's') {
        session = await api('POST', `/sessions/${session.sessionId}/approve`);
      } else {
        const feedback = await ask('Seu feedback: ');
        session = await api('POST', `/sessions/${session.sessionId}/reject`, { feedback });
      }

      printSession(session);
    }

    console.log(`\nProjeto gerado em: ./output/${session.sessionId}/`);
    rl.close();
    return;
  }

  // agente status <sessionId>
  if (args[0] === 'status' && args[1]) {
    const session = await api('GET', `/sessions/${args[1]}`);
    printSession(session);
    rl.close();
    return;
  }

  console.log('Commands:\n  agente init "description"  — start new project\n  agente status <id>          — check session status');
  rl.close();
}

main().catch(err => { console.error(err.message); process.exit(1); });
```

- [ ] **Step 2: Make it executable**

```bash
chmod +x src/interfaces/cli/index.js
```

- [ ] **Step 3: Verify it runs (server must be running)**

```bash
node src/interfaces/cli/index.js
```

Expected output:
```
Commands:
  agente init "description"  — start new project
  agente status <id>          — check session status
```

- [ ] **Step 4: Commit**

```bash
git add src/interfaces/cli/index.js
git commit -m "feat: CLI interativa com fluxo completo de criação de projeto"
```

---

## Task 13: Web UI (React Chat)

**Files:**
- Create: `web/package.json`
- Create: `web/index.html`
- Create: `web/src/main.jsx`
- Create: `web/src/App.jsx`
- Create: `web/src/components/Chat.jsx`
- Modify: `src/interfaces/api/server.js` (serve built web UI)

- [ ] **Step 1: Create web/package.json**

```json
{
  "name": "agente-fullstack-web",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "react": "^18.3.1",
    "react-dom": "^18.3.1"
  },
  "devDependencies": {
    "@vitejs/plugin-react": "^4.3.4",
    "vite": "^5.4.14"
  }
}
```

- [ ] **Step 2: Create web/index.html**

```html
<!DOCTYPE html>
<html lang="pt-BR">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Agente Fullstack</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.jsx"></script>
  </body>
</html>
```

- [ ] **Step 3: Create web/src/main.jsx**

```jsx
// web/src/main.jsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
```

- [ ] **Step 4: Create web/src/App.jsx**

```jsx
// web/src/App.jsx
import React from 'react';
import Chat from './components/Chat.jsx';

const styles = {
  app: { fontFamily: 'system-ui, sans-serif', maxWidth: '800px', margin: '0 auto', padding: '20px' },
  title: { fontSize: '1.5rem', fontWeight: 'bold', marginBottom: '20px' },
};

export default function App() {
  return (
    <div style={styles.app}>
      <div style={styles.title}>Agente Fullstack</div>
      <Chat baseUrl={import.meta.env.VITE_API_URL || 'http://localhost:3000'} />
    </div>
  );
}
```

- [ ] **Step 5: Create web/src/components/Chat.jsx**

```jsx
// web/src/components/Chat.jsx
import React, { useState } from 'react';

const s = {
  container: { display: 'flex', flexDirection: 'column', gap: '16px' },
  messages: { minHeight: '300px', border: '1px solid #ddd', borderRadius: '8px', padding: '16px', overflowY: 'auto', background: '#fafafa' },
  msg: { marginBottom: '12px', padding: '10px', borderRadius: '6px' },
  agentMsg: { background: '#e8f4ff', borderLeft: '3px solid #3b82f6' },
  userMsg: { background: '#f0fdf4', borderLeft: '3px solid #22c55e', textAlign: 'right' },
  inputRow: { display: 'flex', gap: '8px' },
  input: { flex: 1, padding: '10px', border: '1px solid #ddd', borderRadius: '6px', fontSize: '1rem' },
  btn: { padding: '10px 20px', background: '#3b82f6', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontSize: '1rem' },
  btnRed: { padding: '10px 20px', background: '#ef4444', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontSize: '1rem' },
  phase: { fontSize: '0.75rem', color: '#888', marginBottom: '4px' },
  pre: { whiteSpace: 'pre-wrap', fontFamily: 'monospace', fontSize: '0.85rem', margin: 0 },
};

function formatOutput(session) {
  if (!session.outputs) return 'Processando...';
  const fase = session.fase;
  const key = fase === 'qa_docs' ? 'qa' : fase;
  const output = session.outputs[key];
  if (!output) return 'Aguardando output...';
  return JSON.stringify(output, null, 2);
}

export default function Chat({ baseUrl }) {
  const [messages, setMessages] = useState([
    { role: 'agent', text: 'Olá! Descreva o projeto que você quer construir.' },
  ]);
  const [session, setSession] = useState(null);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const addMessage = (role, text) => setMessages(prev => [...prev, { role, text }]);

  async function api(method, path, body) {
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    return res.json();
  }

  async function handleSend() {
    if (!input.trim() || loading) return;
    const text = input.trim();
    setInput('');
    addMessage('user', text);
    setLoading(true);

    try {
      if (!session) {
        // Start new session
        const newSession = await api('POST', '/sessions', { texto: text, arquivos: [], repo: null });
        setSession(newSession);
        addMessage('agent', `Fase: ${newSession.fase}\n\n${formatOutput(newSession)}\n\nDeseja aprovar? (responda "sim" ou forneça feedback)`);
      } else if (text.toLowerCase() === 'sim') {
        const updated = await api('POST', `/sessions/${session.sessionId}/approve`);
        setSession(updated);
        if (updated.status === 'concluido') {
          addMessage('agent', `Projeto entregue em output/${updated.sessionId}/`);
        } else {
          addMessage('agent', `Fase: ${updated.fase}\n\n${formatOutput(updated)}\n\nDeseja aprovar? (responda "sim" ou forneça feedback)`);
        }
      } else {
        // Reject with feedback
        const updated = await api('POST', `/sessions/${session.sessionId}/reject`, { feedback: text });
        setSession(updated);
        addMessage('agent', `Fase revisada: ${updated.fase}\n\n${formatOutput(updated)}\n\nDeseja aprovar? (responda "sim" ou forneça feedback)`);
      }
    } catch (err) {
      addMessage('agent', `Erro: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={s.container}>
      <div style={s.messages}>
        {messages.map((m, i) => (
          <div key={i} style={{ ...s.msg, ...(m.role === 'agent' ? s.agentMsg : s.userMsg) }}>
            <div style={s.phase}>{m.role === 'agent' ? '🤖 Agente' : '👤 Você'}</div>
            <pre style={s.pre}>{m.text}</pre>
          </div>
        ))}
        {loading && <div style={{ ...s.msg, ...s.agentMsg }}><pre style={s.pre}>Processando...</pre></div>}
      </div>
      <div style={s.inputRow}>
        <input
          style={s.input}
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && handleSend()}
          placeholder={session ? '"sim" para aprovar ou escreva feedback' : 'Descreva seu projeto...'}
          disabled={loading}
        />
        <button style={s.btn} onClick={handleSend} disabled={loading}>Enviar</button>
      </div>
    </div>
  );
}
```

- [ ] **Step 6: Install web dependencies**

```bash
cd web && npm install && cd ..
```

- [ ] **Step 7: Build web UI**

```bash
cd web && npm run build && cd ..
```

Expected: `web/dist/` created.

- [ ] **Step 8: Update server to serve web UI**

Read `src/interfaces/api/server.js` first, then add static file serving:

```javascript
// src/interfaces/api/server.js
import express from 'express';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { router } from './routes.js';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const WEB_DIST = join(__dirname, '../../../web/dist');

export function createServer() {
  const app = express();
  app.use(express.json());
  app.use('/sessions', router);
  app.use(express.static(WEB_DIST));
  // SPA fallback
  app.get('*', (req, res) => res.sendFile(join(WEB_DIST, 'index.html')));
  return app;
}
```

- [ ] **Step 9: Re-run API tests to confirm nothing broke**

```bash
npm test -- tests/integration/api.test.js
```

Expected: all 6 still pass.

- [ ] **Step 10: Commit**

```bash
git add web/ src/interfaces/api/server.js
git commit -m "feat: web UI React com chat de checkpoints servida pelo Express"
```

---

## Task 14: Full Integration Test

**Files:**
- Create: `tests/integration/flow.test.js`

This test uses real Redis and real Claude API — requires `.env` with `ANTHROPIC_API_KEY` and a running Redis instance.

- [ ] **Step 1: Write integration test**

```javascript
// tests/integration/flow.test.js
// Run with: ANTHROPIC_API_KEY=sk-ant-... npm run test:integration
import { startSession, approvePhase } from '../../src/orchestrator/orchestrator.js';

const SKIP = !process.env.ANTHROPIC_API_KEY || !process.env.RUN_INTEGRATION;

describe.skipIf(SKIP)('Full session flow (real Claude + real Redis)', () => {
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
```

- [ ] **Step 2: Run (requires env vars)**

```bash
RUN_INTEGRATION=true npm run test:integration -- tests/integration/flow.test.js
```

Expected: both tests pass (may take up to 2 minutes due to Claude API calls).

- [ ] **Step 3: Run unit tests suite to confirm nothing regressed**

```bash
npm run test:unit
```

Expected: all unit tests pass.

- [ ] **Step 4: Final commit**

```bash
git add tests/integration/flow.test.js
git commit -m "test: teste de integração do fluxo completo de sessão"
```

---

## Self-Review

**Spec coverage check:**

| Spec requirement | Tasks |
|---|---|
| Agente Analista | Task 4 |
| Agente Arquiteto | Task 5 |
| Agente Desenvolvedor (com validação de sintaxe) | Tasks 6, 7 |
| Agentes QA + Documentador (paralelo) | Task 8 |
| Orquestrador com checkpoints e rejeições | Task 10 |
| Sessão Redis com TTL 24h | Task 3 |
| File writer /output/{sessionId}/ | Task 9 |
| API REST | Task 11 |
| CLI | Task 12 |
| Web UI (React chat) | Task 13 |
| Retry exponencial na Claude API | Task 2 |
| Erro: rejeição sem feedback (máximo 3x) | Task 10 |
| Erro: sessão expirada → salva session.json | Task 9 |
| Erro: repositório inacessível | Task 6 |
| Testes unitários (Jest + mock) | Tasks 2–10 |
| Testes integração (Supertest) | Task 11 |
| Testes E2E | Task 14 |

All spec requirements covered. ✓
