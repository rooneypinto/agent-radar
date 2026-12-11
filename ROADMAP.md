# Roadmap & Agenda de Implementação (`ROADMAP.md`)

Este documento organiza a agenda estruturada para os próximos ciclos de evolução do **Agent Radar**, desde recursos avançados de visualização até a abertura pública e submissão ao **Antigravity Marketplace**.

---

## Ciclo Atual Concluído — `v0.2.0` (Fundação + Telemetria de Performance + Vitrine)
- [x] Radar azimutal 360° com cone de varredura, ressonância de fósforo e ondas duplas de sonar.
- [x] Leitura incremental de tokens exatos (`transcript.jsonl`) + banner consultivo de `/compact`.
- [x] Medição de latência real (`ms` / `s`) por ferramenta e Inspector de Performance por estação (`Esc`).
- [x] Website estático interativo pronto para GitHub Pages (`docs/index.html`) e preview SVG animado (`assets/preview.svg`).
- [x] Pipeline GitHub Actions CI, `SECURITY.md` e `CHANGELOG.md`.

---

## Próximas Etapas Planejadas

### Etapa 1 — `v0.3.0`: Replay Temporal (`4×`) & Satélites de Subagentes (Concluída)
**Objetivo:** Facilitar a revisão de tarefas autônomas longas (`/goal` e `/teamwork`).
- [x] **Modo Replay da Sessão (`Live` / `Replay 4×`)**:
  - Reproduzir cronologicamente em alta velocidade (`2×` / `4×` / `8×`) os pulsos gravados da conversa selecionada, com scrubber interativo de linha do tempo, botão *Pause / Resume* e retorno imediato ao `Live` (`Esc`).
- [x] **Satélites Identificados em `Agents` e `Browser`**:
  - Diferenciar visualmente por cor, pílula ativa e tooltip o tipo/papel de cada subagente em órbita (`research`, `browser`, `self`, `image-generator`, `workflow` e workers de `swarm`) nas estações `Agents` e `Browser`, exibindo o tempo decorrido em segundos e o histórico recente no Inspector da estação.

### Etapa 2 — `v0.4.0`: Acessibilidade Completa & Diagnóstico One-Click no Chat (Concluída)
**Objetivo:** Polimento de usabilidade universal e integração bidirecional opcional com o chat.
- [x] **Suporte a `prefers-reduced-motion` e Navegação por Teclado**:
  - Pausar automaticamente a rotação contínua quando o sistema operacional solicitar redução de movimento (mantendo os indicadores de estado, contadores e opção de override manual), além de foco completo via `Tab` / `Enter` / `Space` nas 10 estações, núcleo central, pílulas de satélites e feed.
- [x] **Pílula Opcional de Diagnóstico (`app.updateModelContext`)**:
  - Botão opcional *"+ Attach Summary" / "+ Anexar Resumo"* (visível apenas quando o host anunciar a capability `updateModelContext`) para anexar um resumo enxuto e sanitizado de métricas da sessão ao próximo prompt do usuário com 1 clique.

### Etapa 3 — `v0.5.0`: Portabilidade Cross-Platform (macOS, Linux e Windows) & CLI `npx`
**Objetivo:** Garantir instalação sem atrito em qualquer sistema operacional antes da divulgação pública ampla.
1. **Execução Multiplataforma (Windows + Unix)**:
   - Adicionar wrappers compatíveis com Windows (`.cmd` / invocação Node multiplataforma) ao lado dos scripts POSIX `sh` atuais e matriz `os: [ubuntu-latest, macos-latest, windows-latest]` no GitHub Actions CI.
2. **Instalador / Atualizador de 1 Comando (`npx`)**:
   - Publicar binário CLI no `package.json` permitindo instalar ou atualizar com `npx github:rooneypinto/agent-radar install` (e desinstalar limpando dados locais com `--uninstall`).

### Etapa 4 — `v1.0.0`: Lançamento Público, GitHub Pages & Antigravity Marketplace
**Objetivo:** Compartilhar o plugin com a comunidade Antigravity.
1. **Checklist de Abertura do Repositório**:
   - Mudar visibilidade de `rooneypinto/agent-radar` de *Private* para *Public*.
   - Ativar **GitHub Pages** apontando para a branch `main` / pasta `/docs` (publicando automaticamente `https://rooneypinto.github.io/agent-radar/`).
   - Criar a tag e *GitHub Release* oficial `v1.0.0` com capturas reais nos temas Light e Dark.
2. **Submissão ao Antigravity Marketplace**:
   - Validar o pacote final com `agy plugin validate --strict` e submeter o bundle `v1.0.0` ao catálogo de plugins da comunidade Antigravity.
