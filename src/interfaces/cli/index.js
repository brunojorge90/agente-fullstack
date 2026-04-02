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
