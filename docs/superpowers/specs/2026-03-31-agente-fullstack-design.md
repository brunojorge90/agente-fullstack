# Agente Fullstack — Design Spec

**Data:** 2026-03-31
**Status:** Aprovado

---

## Visão Geral

Um agente de IA que recebe a descrição de um problema de software, entende os requisitos, define a arquitetura, gera código, testes e documentação — com checkpoints obrigatórios de aprovação do usuário entre cada fase.

**Escopo:** Generalista (decide a stack ideal para cada problema) com foco em API/Backend-first.
**Provedor de IA:** Claude (Anthropic API) com tool use.
**Entrega:** Código-fonte + testes automatizados + documentação.
**Deploy:** Fora de escopo na versão inicial.

---

## Interfaces

O agente é exposto por três interfaces simultâneas, todas consumindo o mesmo núcleo:

| Interface | Descrição |
|-----------|-----------|
| **Chat Web** | Interface React de chat no browser — usuário descreve o problema em linguagem natural |
| **CLI** | Pacote npm instalável — `agent init "descrição do projeto"` |
| **API REST** | Express endpoints — permite integrações programáticas e automações |

---

## Arquitetura

```
┌─────────────────────────────────────────────────────┐
│                   INTERFACES                        │
│  [Chat Web]    [CLI]    [API REST]                  │
└────────────────────┬────────────────────────────────┘
                     │
┌────────────────────▼────────────────────────────────┐
│              ORQUESTRADOR                           │
│  Gerencia sessão, fases, checkpoints e estado       │
└──┬──────────┬──────────┬──────────┬─────────────────┘
   │          │          │          │
┌──▼──┐  ┌───▼──┐  ┌────▼──┐  ┌───▼────────┐
│Anal │  │Arqu  │  │Desen  │  │QA + Docs   │
│ista │  │iteto │  │volve- │  │(paralelo)  │
│     │  │      │  │dor    │  │            │
└──┬──┘  └───┬──┘  └────┬──┘  └───┬────────┘
   │  ✅chk  │  ✅chk   │  ✅chk  │  ✅chk
   └─────────┴──────────┴─────────┘
                     │
┌────────────────────▼────────────────────────────────┐
│              ENTREGA                                │
│  /output/{sessao}/  → código + testes + docs        │
└─────────────────────────────────────────────────────┘
```

**Stack do agente:**
- **Backend:** Node.js + Express
- **Web UI:** React (chat minimalista)
- **Sessão/Cache:** Redis
- **IA:** Anthropic SDK com tool use
- **CLI:** wrapper Node.js (pacote npm)

---

## Agentes Especializados

Cada agente é uma função Node.js com system prompt específico e tool use. Recebe contexto da sessão e retorna resultado estruturado.

### Agente Analista
- **Entrada:** texto do usuário + documentos + repositório (opcional)
- **Ferramentas:** leitura de arquivos, parsing de documentos, busca em repositório
- **Saída:** `{ problema, requisitos[], restrições[], stackSugerida[], dúvidas[] }`
- **Checkpoint:** apresenta o entendimento — usuário confirma ou corrige

### Agente Arquiteto
- **Entrada:** output aprovado do Analista
- **Ferramentas:** geração de estrutura de pastas, definição de entidades, escolha de stack
- **Saída:** `{ stack, estruturaDePastas, entidades[], endpoints[], diagramaERD }`
- **Checkpoint:** apresenta arquitetura completa antes de qualquer código

### Agente Desenvolvedor
- **Entrada:** output aprovado do Arquiteto
- **Ferramentas:** escrita de arquivos, geração de código por módulo, validação de sintaxe
- **Saída:** arquivos em `/output/{sessionId}/src/`
- **Checkpoint:** lista arquivos gerados com descrição de cada um

### Agente QA *(paralelo com Documentador)*
- **Entrada:** código gerado
- **Saída:** testes unitários + integração em `/output/{sessionId}/tests/`
- **Validação:** roda os testes gerados e reporta cobertura; sinaliza se < 70%

### Agente Documentador *(paralelo com QA)*
- **Entrada:** código + arquitetura
- **Saída:** README, architecture.md, decisions.md em `/output/{sessionId}/docs/`

**Checkpoint da fase QA+Docs:** ocorre após ambos os agentes concluírem. O orquestrador apresenta um resumo unificado (cobertura de testes + lista de docs gerados) e aguarda aprovação antes de avançar para a entrega.

---

## Fluxo de Dados e Sessão

### Modelo de sessão (Redis)

```json
{
  "sessionId": "uuid",
  "status": "aguardando_aprovacao | em_progresso | concluido",
  "fase": "analise | arquitetura | desenvolvimento | qa_docs | entrega",
  "input": { "texto": "...", "arquivos": [], "repo": null },
  "outputs": {
    "analista": {},
    "arquiteto": {},
    "desenvolvedor": {},
    "qa": {},
    "documentador": {}
  },
  "historico": [{ "fase": "analise", "aprovadoEm": "timestamp" }]
}
```

### Fluxo de checkpoint

```
Usuário envia input
  → Orquestrador cria/retoma sessão
  → Executa agente da fase atual
  → Salva output no Redis
  → Retorna: "Aqui está o resultado da fase X. Aprovar?"
Usuário aprova → avança para próxima fase
Usuário rejeita → reexecuta com feedback como contexto adicional
```

### Estrutura de output

```
/output/{sessionId}/
  ├── src/              ← código gerado
  ├── tests/            ← testes (Jest, Pytest, etc.)
  ├── docs/
  │   ├── README.md
  │   ├── architecture.md
  │   └── decisions.md
  └── session.json      ← histórico completo da sessão
```

---

## Tratamento de Erros

| Cenário | Comportamento |
|---------|--------------|
| Falha na Claude API | Retry com backoff exponencial (3 tentativas); se persistir, sessão pausada e estado preservado no Redis |
| Rejeição sem feedback suficiente | Agente pergunta especificamente o que precisa mudar; máximo 3 reexecuções por fase |
| Sessão expirada | Redis TTL de 24h; estado salvo em `session.json` antes de expirar |
| Código com erro de sintaxe | Validação automática antes de salvar (parser adequado para a linguagem gerada); reexecução do trecho sem checkpoint |
| Repositório inacessível | Falha rápida com mensagem clara antes de iniciar a sessão |

---

## Testes do Sistema

| Camada | Ferramenta | O que cobre |
|--------|-----------|-------------|
| Unitários | Jest | Cada agente isolado com mock da Claude API |
| Integração | Jest + Redis containerizado | Fluxo completo de sessão, transição de fases, geração de arquivos |
| E2E Web | Playwright | Simula usuário descrevendo problema e aprovando cada fase |
| E2E CLI | Script bash | Fluxo completo via terminal, valida arquivos de saída |
| E2E API | Coleção de requisições (estilo ce-contract-tests) | Endpoints REST do orquestrador |
| Qualidade do output | Agente QA valida seus próprios outputs | Cobertura mínima de 70% sinalizada antes da entrega |
