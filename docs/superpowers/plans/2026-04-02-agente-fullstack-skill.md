# Agente Fullstack Skill — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create a personal Claude Code skill (`~/.claude/skills/agente-fullstack/SKILL.md`) that orchestrates a pipeline of 5 specialized AI agents to generate a complete software project (code + tests + docs) from a text description, running entirely inside Claude Code via subagents — no external API, no Redis, no server.

**Architecture:** Single SKILL.md file in the user's personal skills directory. When invoked via `/agente-fullstack`, Claude reads the skill and follows its step-by-step instructions to dispatch subagents (Sonnet for code agents, Gemini MCP for Documentador), collect approvals, and write output files to `./output/{project-name}/`.

**Tech Stack:** Claude Code Skill (Markdown), Claude Sonnet subagents via Agent tool, Gemini via `mcp__gemini__gemini-analyze-code`, Write tool for file output, Bash tool for git commits.

---

## File Map

```
C:/Users/Dell/.claude/skills/
  agente-fullstack/
    SKILL.md          ← skill completa com instruções passo a passo
```

---

## Task 1: Create Skill Directory and Write SKILL.md

**Files:**
- Create: `C:/Users/Dell/.claude/skills/agente-fullstack/SKILL.md`

- [ ] **Step 1: Verify skills directory exists**

```bash
ls C:/Users/Dell/.claude/skills/ 2>/dev/null || echo "directory does not exist"
```

If directory doesn't exist, create it:
```bash
mkdir -p C:/Users/Dell/.claude/skills/agente-fullstack
```

- [ ] **Step 2: Create SKILL.md**

Create `C:/Users/Dell/.claude/skills/agente-fullstack/SKILL.md` with the following content:

```markdown
---
name: agente-fullstack
description: Use when the user wants to build a new software project from a text description — dispatches specialized AI agents (analyst, architect, developer, QA, documentation) with interactive approval checkpoints between phases; saves complete project to ./output/
---

# Agente Fullstack

Pipeline de 5 agentes IA especializados que gera um projeto completo (código + testes + documentação) a partir de uma descrição. Roda inteiramente via subagentes do Claude Code — sem API externa, sem servidor, sem Redis.

## Fluxo

```
Entrada → Analista → ✅ → Arquiteto → ✅ → Desenvolvedor → ✅ → QA + Documentador → ✅ → Entrega
                     ↺ feedback (máx 3x por fase)
```

---

## PASSO 1 — Coletar entrada

Se a skill foi invocada **sem argumento**, pergunte:
```
Descreva o projeto que você quer construir:
```

Após receber a descrição, pergunte:
```
Quer adicionar arquivos de contexto? (ERD, wireframe, requisitos)
Informe o caminho dos arquivos ou pressione Enter para pular:
```

Se o usuário informar caminhos, leia o conteúdo de cada arquivo com o Read tool e guarde como `arquivosContexto`.

Inicialize as variáveis de estado:
- `descricao` = texto informado
- `arquivosContexto` = conteúdo dos arquivos (ou vazio)
- `rejeicoes` = `{ analise: 0, arquitetura: 0, desenvolvimento: 0, qa_docs: 0 }`
- `commitsPendentes` = false

---

## PASSO 2 — Fase: Analista

Despache um subagente com `model: "sonnet"` e este prompt exato:

```
Você é um analista de software sênior. Analise o problema abaixo e retorne um objeto JSON com EXATAMENTE estes campos (sem explicações adicionais, apenas o JSON):

{
  "nomeDoProjeto": "slug-kebab-case inferido da descrição (ex: todo-api, ecommerce-api, blog-cms)",
  "problema": "descrição clara em 1 parágrafo do que precisa ser construído",
  "requisitos": ["requisito funcional 1", "requisito funcional 2"],
  "restricoes": ["restrição técnica 1", "restrição não-funcional 2"],
  "stackSugerida": ["Node.js", "Express", "PostgreSQL"],
  "duvidas": ["dúvida aberta 1"] 
}

Problema: {DESCRICAO}
{SE_ARQUIVOS: "Arquivos de contexto:\n{ARQUIVOS_CONTEXTO}"}
{SE_REJEICAO: "Feedback do usuário sobre análise anterior: {FEEDBACK}"}
```

Guarde o resultado como `analise`.

Mostre ao usuário:
```
📋 ANÁLISE CONCLUÍDA

Projeto: {analise.nomeDoProjeto}
Problema: {analise.problema}

Requisitos:
{analise.requisitos mapeados com bullet points}

Stack sugerida: {analise.stackSugerida.join(", ")}

{SE_DUVIDAS: "Dúvidas em aberto:\n{analise.duvidas mapeados com bullet points}"}
```

Aplique o **CHECKPOINT** (Passo 7).

---

## PASSO 3 — Fase: Arquiteto

Despache um subagente com `model: "sonnet"` e este prompt exato:

```
Você é um arquiteto de software sênior. Com base na análise aprovada, projete a arquitetura completa e retorne JSON (sem explicações, apenas o JSON):

{
  "stack": ["Node.js", "Express", "PostgreSQL", "JWT"],
  "estruturaDePastas": "src/\n  routes/\n    tasks.js\n  models/\n    Task.js\n  middleware/\npackage.json\n.env.example",
  "entidades": [
    {"nome": "Task", "campos": ["id UUID PK", "title VARCHAR(255)", "done BOOLEAN", "createdAt TIMESTAMP"]}
  ],
  "endpoints": [
    {"metodo": "GET", "rota": "/tasks", "descricao": "Lista todas as tarefas"},
    {"metodo": "POST", "rota": "/tasks", "descricao": "Cria nova tarefa"}
  ],
  "diagramaERD": "Task(id PK, title, done, userId FK)\nUser(id PK, email, passwordHash)"
}

Análise aprovada:
{ANALISE_JSON}
{SE_REJEICAO: "Feedback do usuário sobre arquitetura anterior: {FEEDBACK}"}
```

Guarde o resultado como `arquitetura`.

Mostre ao usuário:
```
🏗️ ARQUITETURA CONCLUÍDA

Stack: {arquitetura.stack.join(", ")}

Estrutura de pastas:
{arquitetura.estruturaDePastas}

Entidades: {arquitetura.entidades.map(e => e.nome).join(", ")}

Endpoints ({arquitetura.endpoints.length}):
{arquitetura.endpoints mapeados como "METHOD /rota — descrição"}
```

Aplique o **CHECKPOINT** (Passo 7).

---

## PASSO 4 — Fase: Desenvolvedor

Despache um subagente com `model: "sonnet"` e este prompt exato:

```
Você é um desenvolvedor sênior. Implemente TODOS os arquivos do projeto baseado na arquitetura abaixo.
Retorne JSON (sem explicações, apenas o JSON):

{
  "arquivos": [
    {"caminho": "src/index.js", "conteudo": "código completo aqui", "linguagem": "js"},
    {"caminho": "package.json", "conteudo": "{...}", "linguagem": "json"},
    {"caminho": ".env.example", "conteudo": "PORT=3000\nDB_URL=...", "linguagem": "env"},
    {"caminho": ".gitignore", "conteudo": "node_modules/\n.env", "linguagem": "gitignore"}
  ]
}

REGRAS OBRIGATÓRIAS:
- Código COMPLETO e funcional — sem placeholders, sem "// TODO", sem "// implement here"
- Inclua package.json com todas as dependências
- Inclua .env.example e .gitignore
- Todos os imports/requires devem estar corretos

Arquitetura aprovada:
{ARQUITETURA_JSON}
{SE_REJEICAO: "Feedback do usuário sobre código anterior: {FEEDBACK}"}
```

Guarde o resultado como `codigo`.

Mostre ao usuário:
```
💻 DESENVOLVIMENTO CONCLUÍDO

Arquivos gerados ({codigo.arquivos.length}):
{codigo.arquivos mapeados como "  {linguagem}  {caminho}"}
```

Aplique o **CHECKPOINT** (Passo 7).

---

## PASSO 5 — Fase: QA + Documentador (paralelo)

Despache **DOIS subagentes em paralelo** (mesmo message, dois Agent tool calls):

### Subagente QA (model: "sonnet")

```
Você é um engenheiro de QA sênior. Escreva testes unitários e de integração completos para o código abaixo.
Retorne JSON (sem explicações, apenas o JSON):

{
  "arquivos": [
    {"caminho": "tests/tasks.test.js", "conteudo": "código de teste completo", "linguagem": "js"}
  ],
  "cobertura": 85,
  "aviso": null
}

Se cobertura estimada < 70%, preencha "aviso" com explicação.
Testes devem ser completos e executáveis — sem mocks incompletos.

Código aprovado:
{CODIGO_JSON}
{SE_REJEICAO: "Feedback do usuário sobre testes anteriores: {FEEDBACK}"}
```

### Subagente Documentador (Gemini via MCP)

Use `mcp__gemini__gemini-analyze-code` com este prompt:

```
Analise o código e a arquitetura abaixo e gere três documentos Markdown.
Retorne JSON com exatamente: {"readme": "...", "architecture": "...", "decisions": "..."}

README.md deve conter: descrição do projeto, pré-requisitos, instalação passo a passo, variáveis de ambiente, exemplos de uso da API com curl, estrutura de pastas.

architecture.md deve conter: visão geral da arquitetura, diagrama de componentes em texto ASCII, fluxo de dados, decisões de design.

decisions.md deve conter: 3-5 ADRs (Architecture Decision Records) no formato:
## ADR-001: Título
**Status:** Aceito
**Contexto:** ...
**Decisão:** ...
**Consequências:** ...

Arquitetura:
{ARQUITETURA_JSON}

Arquivos do projeto:
{CODIGO_ARQUIVOS mapeados como "### {caminho}\n```{linguagem}\n{conteudo}\n```"}
```

Guarde resultados como `qa` e `documentador`.

Mostre ao usuário:
```
🧪 QA CONCLUÍDO
Arquivos de teste ({qa.arquivos.length}): {qa.arquivos.map(f => f.caminho).join(", ")}
Cobertura estimada: {qa.cobertura}%
{SE_AVISO: "⚠️ {qa.aviso}"}

📚 DOCUMENTAÇÃO CONCLUÍDA (via Gemini)
  ✓ README.md
  ✓ architecture.md  
  ✓ decisions.md
```

Aplique o **CHECKPOINT** (Passo 7).

---

## PASSO 6 — Entrega Final

Use o **Write tool** para salvar todos os arquivos:

1. Para cada arquivo em `codigo.arquivos`:
   - Salvar em `./output/{nomeDoProjeto}/{arquivo.caminho}`

2. Para cada arquivo em `qa.arquivos`:
   - Salvar em `./output/{nomeDoProjeto}/{arquivo.caminho}`

3. Documentação:
   - `./output/{nomeDoProjeto}/docs/README.md` ← `documentador.readme`
   - `./output/{nomeDoProjeto}/docs/architecture.md` ← `documentador.architecture`
   - `./output/{nomeDoProjeto}/docs/decisions.md` ← `documentador.decisions`

4. Histórico:
   - `./output/{nomeDoProjeto}/session.json` ← JSON com todas as fases aprovadas e timestamps

Se `commitsPendentes` for true, pergunte:
```
Quer commitar todos os arquivos gerados? (sim / não)
```
Se sim: execute `git add ./output/{nomeDoProjeto}/ && git commit -m "agente: projeto {nomeDoProjeto} entregue"`

Mostre mensagem final:
```
✅ Projeto gerado em ./output/{nomeDoProjeto}/

Fases concluídas:
  ✓ Análise
  ✓ Arquitetura
  ✓ Desenvolvimento
  ✓ QA + Documentação

Para começar:
  cd output/{nomeDoProjeto}
  cat docs/README.md
```

---

## PASSO 7 — Checkpoint (executar após CADA fase aprovada)

### Pergunta ao usuário:
```
Aprovar {FASE}? 
→ "sim" para avançar  
→ Ou escreva seu feedback para refinar
```

### Se o usuário responder "sim":

1. Pergunte: `"Quer fazer um commit desta fase? (sim / não)"`
2. Se sim:
   ```bash
   git add . && git commit -m "agente: {fase} aprovada — {nomeDoProjeto}"
   ```
   (ex: `"agente: analise aprovada — todo-api"`)
3. Se não: defina `commitsPendentes = true`
4. Avance para o próximo passo do pipeline

### Se o usuário der feedback:

1. Incremente `rejeicoes.{fase}`
2. Se `rejeicoes.{fase} < 3`:
   - Reexecute o subagente da fase com o feedback incorporado no campo `{SE_REJEICAO}`
   - Volte ao início do Checkpoint
3. Se `rejeicoes.{fase} == 3`:
   ```
   Limite de 3 rejeições atingido para esta fase.
   Tentar mais uma vez ou avançar com o último resultado?
   → "tentar" ou "avançar"
   ```
   - Se "tentar": reexecute mais uma vez com o feedback
   - Se "avançar": use o último resultado e avance normalmente
```

- [ ] **Step 3: Verify the file was created**

```bash
ls C:/Users/Dell/.claude/skills/agente-fullstack/
```

Expected: `SKILL.md` present

- [ ] **Step 4: Verify frontmatter is valid**

Check the first 5 lines — must start with `---` and have `name` and `description` fields.

```bash
head -5 C:/Users/Dell/.claude/skills/agente-fullstack/SKILL.md
```

Expected:
```
---
name: agente-fullstack
description: Use when the user wants to build a new software project...
---
```

- [ ] **Step 5: Commit skill to the project repo**

```bash
cd C:/Users/Dell/Documents/Projetos/Agente_fullstack
git add docs/superpowers/plans/2026-04-02-agente-fullstack-skill.md
git commit -m "docs: plano de implementação da skill agente-fullstack"
git push
```

---

## Task 2: Test the Skill (Smoke Test)

**Files:**
- Read: `C:/Users/Dell/.claude/skills/agente-fullstack/SKILL.md`

- [ ] **Step 1: Verify skill is listed as available**

In a Claude Code session, check that the skill appears in the system-reminder skills list. The skill should appear as `agente-fullstack` with the description starting with "Use when the user wants to build a new software project".

- [ ] **Step 2: Invoke the skill with a simple test**

Use the Skill tool to invoke `agente-fullstack` with the argument `"crie um script Node.js simples que lê um arquivo CSV e imprime as linhas no console"`.

Expected behavior:
1. Skill reads the SKILL.md
2. Dispatches Analista subagent (Sonnet)
3. Shows structured analysis
4. Asks for approval

- [ ] **Step 3: Verify checkpoint works**

Respond with feedback (not "sim") and confirm:
- Analista re-runs with the feedback
- Rejection counter increments
- Output is updated

- [ ] **Step 4: Complete one full pipeline run**

Approve all phases through to Entrega. Verify:
- `./output/{nomeDoProjeto}/` directory is created
- `src/` files exist with content
- `tests/` files exist with content
- `docs/README.md` exists (from Gemini)
- `session.json` exists

---

## Self-Review

**Spec coverage check:**

| Spec requirement | Task |
|---|---|
| Invocação com argumento E interativa | Task 1 (PASSO 1) |
| Arquivos de contexto opcionais | Task 1 (PASSO 1) |
| Analista → JSON estruturado | Task 1 (PASSO 2) |
| Arquiteto → JSON estruturado | Task 1 (PASSO 3) |
| Desenvolvedor → arquivos completos sem placeholders | Task 1 (PASSO 4) |
| QA + Documentador em paralelo | Task 1 (PASSO 5) |
| Documentador via Gemini MCP | Task 1 (PASSO 5) |
| Checkpoint com aprovação/feedback | Task 1 (PASSO 7) |
| Máximo 3 rejeições por fase | Task 1 (PASSO 7) |
| Commit opcional por fase | Task 1 (PASSO 7) |
| Output em ./output/{nomeDoProjeto}/ | Task 1 (PASSO 6) |
| session.json com histórico | Task 1 (PASSO 6) |
| Commit final se arquivos pendentes | Task 1 (PASSO 6) |
| Mensagem final com resumo | Task 1 (PASSO 6) |

All requirements covered. ✓
