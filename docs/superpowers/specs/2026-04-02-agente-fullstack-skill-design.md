# Agente Fullstack — Skill Design

**Data:** 2026-04-02  
**Status:** Aprovado

---

## Visão Geral

Skill para Claude Code que transforma uma descrição de problema em código + testes + documentação, orquestrando um pipeline de 5 agentes especializados com checkpoints de aprovação interativos entre cada fase.

**Diferença do serviço Node.js existente:** Roda inteiramente dentro do Claude Code via subagentes — sem API externa, sem Redis, sem servidor. Usa tokens do plano Claude + Gemini (via MCP) para o Documentador.

---

## Invocação

```bash
/agente-fullstack "crie uma API REST de tarefas com Node.js"  # com argumento
/agente-fullstack                                              # interativo (skill pergunta a descrição)
```

**Contexto adicional opcional (arquivos):**  
Após receber a descrição, a skill pergunta se o usuário quer adicionar arquivos de contexto (ERD, wireframe, CSV de requisitos). O usuário informa o caminho relativo ou absoluto dos arquivos.

---

## Output

Todos os arquivos gerados são salvos em:

```
./output/{nome-inferido-do-projeto}/
  src/              ← código gerado pelo Desenvolvedor
  tests/            ← testes gerados pelo QA
  docs/
    README.md       ← gerado pelo Documentador (Gemini)
    architecture.md
    decisions.md
  session.json      ← histórico completo das fases e aprovações
```

O `nome-inferido-do-projeto` é gerado pelo Analista com base na descrição (ex: `"API de tarefas"` → `todo-api`).

---

## Pipeline

```
Entrada → Analista → ✅ → Arquiteto → ✅ → Desenvolvedor → ✅ → QA + Documentador → ✅ → Entrega
                     ↺ feedback (máx 3x por fase)
```

### Regras de checkpoint

- Após cada fase, Claude mostra o output formatado e pergunta: **"Aprovar? (sim / feedback)"**
- Se feedback → subagente reexecuta com o feedback incorporado
- Máximo de 3 rejeições por fase
- Se atingir 3 rejeições: `"Limite atingido. Quer tentar mais uma vez ou avançar mesmo assim?"`
- QA e Documentador rodam **em paralelo** (dois subagentes simultâneos)

### Commit opcional por fase

Após aprovação de cada fase, Claude pergunta:
```
Quer fazer um commit desta fase? (sim / não)
```
- Se **sim** → `git add . && git commit -m "agente: {fase} aprovada — {nome-do-projeto}"`  
  Exemplo: `"agente: analise aprovada — todo-api"`
- Se **não** → avança para a próxima fase sem commitar
- Na entrega final, se houver arquivos sem commit, Claude pergunta automaticamente se quer commitar tudo de uma vez

---

## Agentes

| Agente | Modelo | Recebe | Entrega |
|--------|--------|--------|---------|
| **Analista** | Claude Sonnet | descrição + arquivos opcionais + feedback | `{ problema, requisitos, restricoes, stackSugerida, duvidas, nomeDoProjeto }` |
| **Arquiteto** | Claude Sonnet | análise aprovada + feedback | `{ stack, estruturaDePastas, entidades, endpoints, diagramaERD }` |
| **Desenvolvedor** | Claude Sonnet | arquitetura aprovada + feedback | `[{ caminho, conteudo, linguagem }]` |
| **QA** | Claude Sonnet | código aprovado + feedback | `{ arquivos: [{ caminho, conteudo }], cobertura }` |
| **Documentador** | Gemini (`mcp__gemini__gemini-analyze-code`) | código + arquitetura aprovados | `{ readme, architecture, decisions }` |

### Princípio de contexto mínimo

Cada subagente recebe **apenas o necessário para sua fase** — não herda a conversa inteira. A skill monta o prompt explicitamente com:
- Seu papel e output esperado
- Os inputs da fase anterior (aprovados)
- O feedback do usuário (se for rejeição)

---

## Prompts dos Agentes

### Analista

```
Você é um analista de software sênior. Analise o problema e extraia estrutura JSON com:
- problema: descrição clara em 1 parágrafo
- requisitos: lista de requisitos funcionais
- restricoes: restrições técnicas e não-funcionais
- stackSugerida: stack recomendada
- duvidas: perguntas abertas para o usuário
- nomeDoProjeto: slug kebab-case inferido da descrição (ex: todo-api)

Problema: {descrição}
Arquivos de contexto: {se houver}
Feedback anterior: {se for rejeição}
```

### Arquiteto

```
Você é um arquiteto de software sênior. Com base na análise aprovada, projete a arquitetura completa como JSON:
- stack: lista de tecnologias finais
- estruturaDePastas: árvore de diretórios em texto
- entidades: [{ nome, campos[] }]
- endpoints: [{ metodo, rota, descricao }]
- diagramaERD: diagrama ER em texto

Análise aprovada: {analise}
Feedback anterior: {se for rejeição}
```

### Desenvolvedor

```
Você é um desenvolvedor sênior. Implemente TODOS os arquivos do projeto baseado na arquitetura abaixo.
Para cada arquivo retorne: caminho relativo, conteúdo completo, linguagem.
Gere código completo e funcional — sem placeholders.

Arquitetura aprovada: {arquitetura}
Feedback anterior: {se for rejeição}
```

### QA

```
Você é um engenheiro de QA sênior. Escreva testes unitários e de integração para o código abaixo.
Retorne lista de arquivos de teste com caminho, conteúdo e linguagem.
Estime a cobertura percentual.

Código aprovado: {codigo}
Feedback anterior: {se for rejeição}
```

### Documentador (Gemini)

Usa `mcp__gemini__gemini-analyze-code` com o código + arquitetura aprovados. Solicita:
- `README.md` completo com instalação, uso e exemplos
- `architecture.md` descrevendo as decisões de arquitetura
- `decisions.md` no estilo ADR (Architecture Decision Records)

---

## Mensagem Final

```
✅ Projeto gerado em ./output/{nome-do-projeto}/

Fases concluídas:
  ✓ Análise         (aprovado na 1ª tentativa)
  ✓ Arquitetura     (aprovado na 1ª tentativa)
  ✓ Desenvolvimento (aprovado após 1 feedback)
  ✓ QA              (aprovado na 1ª tentativa)
  ✓ Documentação    (aprovado na 1ª tentativa)

Para usar o projeto:
  cd output/{nome-do-projeto} && npm install && npm start
```

---

## Localização da Skill

```
~/.claude/skills/agente-fullstack/SKILL.md
```

Skill pessoal — disponível em qualquer projeto via `/agente-fullstack`.

---

## Não está no escopo

- Suporte a repositório Git como contexto (somente arquivos locais)
- Flag `--quality` para escolha de modelo (Sonnet fixo para todos)
- Execução automática do código gerado
- Publicação do projeto gerado
