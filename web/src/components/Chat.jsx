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
    { role: 'agent', text: 'Ol\u00e1! Descreva o projeto que voc\u00ea quer construir.' },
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
        const newSession = await api('POST', '/sessions', { texto: text, arquivos: [], repo: null });
        setSession(newSession);
        addMessage('agent', `Fase: ${newSession.fase}\n\n${formatOutput(newSession)}\n\nDeseja aprovar? (responda "sim" ou forne\u00e7a feedback)`);
      } else if (text.toLowerCase() === 'sim') {
        const updated = await api('POST', `/sessions/${session.sessionId}/approve`);
        setSession(updated);
        if (updated.status === 'concluido') {
          addMessage('agent', `Projeto entregue em output/${updated.sessionId}/`);
        } else {
          addMessage('agent', `Fase: ${updated.fase}\n\n${formatOutput(updated)}\n\nDeseja aprovar? (responda "sim" ou forne\u00e7a feedback)`);
        }
      } else {
        const updated = await api('POST', `/sessions/${session.sessionId}/reject`, { feedback: text });
        setSession(updated);
        addMessage('agent', `Fase revisada: ${updated.fase}\n\n${formatOutput(updated)}\n\nDeseja aprovar? (responda "sim" ou forne\u00e7a feedback)`);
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
            <div style={s.phase}>{m.role === 'agent' ? 'Agente' : 'Voc\u00ea'}</div>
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
