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

async function runPhaseAgents(session, feedback = null) {
  const { fase, input, outputs } = session;

  switch (fase) {
    case 'analise':
      return { analista: await runAnalista(input, feedback) };

    case 'arquitetura':
      return { arquiteto: await runArquiteto(outputs.analista, feedback) };

    case 'desenvolvimento':
      return { desenvolvedor: await runDesenvolvedor(outputs.arquiteto, feedback) };

    case 'entrega': {
      const [qa, documentador] = await Promise.all([
        runQA(outputs.desenvolvedor),
        runDocumentador(outputs.desenvolvedor, outputs.arquiteto),
      ]);
      await writeSessionOutput(session);
      return { qa, documentador };
    }

    case 'qa_docs':
      // qa_docs is a checkpoint phase — agents run when advancing to entrega
      return {};

    default:
      throw new Error(`Unknown phase: ${fase}`);
  }
}

export async function startSession(input) {
  const session = await createSession(input);
  const phaseOutputs = await runPhaseAgents(session);
  const updates = {
    outputs: { ...session.outputs, ...phaseOutputs },
    status: 'aguardando_aprovacao',
  };
  await updateSession(session.sessionId, updates);
  return { ...session, ...updates };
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

  // Run agents for next phase
  const phaseOutputs = await runPhaseAgents(advanced);

  const isFinal = nextPhase === 'entrega';
  const updates = {
    outputs: { ...advanced.outputs, ...phaseOutputs },
    status: isFinal ? 'concluido' : 'aguardando_aprovacao',
    fase: nextPhase,
  };
  await updateSession(sessionId, updates);
  return { ...advanced, ...updates };
}

export async function rejectPhase(sessionId, feedback) {
  const session = await getSession(sessionId);
  const rejeicoes = { ...session.rejeicoes };
  rejeicoes[session.fase] = (rejeicoes[session.fase] || 0) + 1;

  if (rejeicoes[session.fase] > MAX_REJECTIONS) {
    throw new Error(`Maximum rejections (${MAX_REJECTIONS}) reached for phase: ${session.fase}`);
  }

  await updateSession(sessionId, { rejeicoes });
  const phaseOutputs = await runPhaseAgents(session, feedback);

  const updates = {
    outputs: { ...session.outputs, ...phaseOutputs },
    status: 'aguardando_aprovacao',
  };
  await updateSession(sessionId, updates);
  return { ...session, ...updates };
}
