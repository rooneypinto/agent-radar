# Agent Radar (`agent-radar`) para Google Antigravity

[![CI](https://github.com/rooneypinto/agent-radar/actions/workflows/ci.yml/badge.svg)](https://github.com/rooneypinto/agent-radar/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/rooneypinto/agent-radar?display_name=tag&color=10b981)](https://github.com/rooneypinto/agent-radar/releases)
[![Simulador Interativo](https://img.shields.io/badge/Simulador-Interativo-8b5cf6?logo=githubpages&logoColor=white)](https://rooneypinto.github.io/agent-radar/)
[![100% Local](https://img.shields.io/badge/Telemetria-100%25%20Local%20%C2%B7%200%20Tokens-06b6d4)](./SECURITY.md)
[![Node.js >= 20](https://img.shields.io/badge/node-%3E%3D20-339933?logo=node.js&logoColor=white)](./package.json)
[![Stars](https://img.shields.io/github/stars/rooneypinto/agent-radar?style=flat&color=eab308)](https://github.com/rooneypinto/agent-radar/stargazers)
[![Licença: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

**Idioma:** [English](./README.md) · Português

**Website e Simulador Interativo:** [`https://rooneypinto.github.io/agent-radar/`](https://rooneypinto.github.io/agent-radar/) · **Código-fonte:** [`docs/index.html`](./docs/index.html)

![Prévia Animada do Agent Radar](./assets/preview.svg)

Sessões modernas com agentes de IA orquestram dezenas de leituras paralelas de arquivos, comandos no terminal, buscas na web, servidores MCP, skills e subagentes em segundo plano — geralmente espalhados em logs longos onde é difícil perceber o que o agente está fazendo agora, onde estão os gargalos de latência ou quão perto a conversa está de saturar a janela de contexto. O **Agent Radar** traz observabilidade imediata e visual para o **Google Antigravity**, abrindo um radar radial de telemetria ao vivo diretamente no **Painel Lateral (`+` → Agent Radar)**.

Em vez de decifrar traces extensos, cada turno é animado em tempo real em **10 estações periféricas nativas** (*You, Model, Memory, Files, Shell, Network, Browser, Agents, Skills, Hooks*) ao redor de um **Anel Exato de Saturação da Janela de Contexto**, lido incrementalmente do `transcript.jsonl` local (escala `200k` / `1M`, com avisos proativos para `/compact`). Você pode inspecionar a latência real por chamada no **Inspetor de Estação**, acompanhar satélites orbitais coloridos para subagentes e workflows ativos, abrir qualquer evento na gaveta de detalhes ou revisar execuções longas de `/goal` e `/teamwork` com o **Modo Replay (`2×` / `4×` / `8×`)**.

Projetado desde o início como um **observador passivo 100% local e sem tráfego de rede**, o Agent Radar usa ferramentas MCP exclusivas do app (`visibility: ["app"]`) para que as atualizações em tempo real consumam **zero tokens extras de LLM**. A sanitização estrita *Name-Only* garante que prompts, caminhos completos, argumentos de shell e parâmetros de URL nunca sejam gravados em disco (auditado em [`SECURITY.md`](./SECURITY.md) e verificado no CI), com sincronização automática de tema Claro/Escuro, acessibilidade completa (`prefers-reduced-motion` e navegação por teclado), interface bilíngue **`EN / PT`** e instalação em um comando no **macOS, Linux e Windows**.

---

## Instalação Rápida (macOS, Linux e Windows)

Os bundles pré-compilados sem dependências de runtime (`dist/` e `hooks/observe.mjs`) já vêm incluídos, dispensando etapa de build. Requer Google Antigravity e Node.js 20+.

**Opção A — Instalador em um comando (macOS, Linux e Windows):**

```bash
npx github:rooneypinto/agent-radar install     # instalar ou atualizar
npx github:rooneypinto/agent-radar status      # verificar versão instalada
npx github:rooneypinto/agent-radar uninstall   # remover (adicione --purge para apagar a telemetria local)
```

No Windows, o instalador gera `hooks.json` e `mcp_config.json` nativos que invocam o Node.js diretamente (o Antigravity executa hooks via `cmd /c`, sem `sh`).

**Opção B — Clone via Git (macOS e Linux):**

```bash
git clone https://github.com/rooneypinto/agent-radar.git ~/.gemini/config/plugins/agent-radar
```

O Antigravity descobre o plugin automaticamente — sem precisar reiniciar. Abra pelo **Painel Lateral `+` → Agent Radar** ou digite `/agent-radar` no chat.

---

## Por que "Agent Radar"?

O **Agent Radar** adota a metáfora de engenharia de um **Radar de Telemetria Passiva** (*Real-time Agent Detection And Ranging*):

1. **Detecção Azimutal 360° (*Varredura Setorial*)**: Em vez de um log vertical infinito, o radar posiciona o núcleo da sessão em `(0, 0)` e distribui cada subsistema operacional em 10 azimutes fixos (*You, Model, Memory, Files, Shell, Network, Browser, Agents, Skills, Hooks*). Um feixe rotativo varre continuamente o escopo, iluminando setores ativos com brilho fosforescente e ondas de sonar.
2. **Alcance do Horizonte Cognitivo (*Context Horizon*)**: O medidor central calcula a proximidade exata de tokens (`input + cached + output`) até o limite da janela de contexto (`70%` alerta âmbar, `90%` alerta vermelho e aviso acionável para `/compact` a partir de `75%`).
3. **Princípio do Radar Passivo (*Observação sem Interferência*)**: Assim como um radar passivo detecta alvos apenas escutando reflexos sem emitir sinal disruptivo, o **Agent Radar** escuta hooks locais de ciclo de vida sem fazer chamadas de rede, sem gastar tokens de LLM e sem alterar prompts, permissões ou privacidade.

---

## Principais Recursos

- **10 Estações Nativas do Antigravity**: `You`, `Model`, `Memory`, `Files`, `Shell`, `Network`, `Browser` (com satélites rosa orbitando), `Agents` (satélites coloridos por tipo com tempo decorrido), `Skills` (detecção automática de `SKILL.md`) e `Hooks`.
- **Modo Replay de Sessão (`Replay 4×` / `2×` / `8×`)**: Reproduz cronologicamente até 160 pulsos gravados com compressão de pausas ociosas, barra de linha do tempo interativa, *Pausar/Retomar* e retorno imediato ao modo `Live` (`Esc`).
- **Latência Real por Chamada, Inspetor de Estação e Gaveta de Detalhes**: Mede a duração (`ms`/`s`) entre `PreToolUse` e `PostToolUse`, abre um **Inspetor de Performance** ao clicar em qualquer estação e exibe detalhes completos ao clicar em um evento (`Esc` para fechar).
- **Anel Exato de Saturação de Contexto + Guia `?` Integrado**: Lê `input_tokens + cache_read_tokens + output_tokens` incrementalmente do `transcript.jsonl`, com alternância em 1 clique entre **200k** e **1M**.
- **Interface Bilíngue (`EN` / `PT`) e Sincronização de Tema**: Alterna instantaneamente entre inglês e português e acompanha o tema Claro/Escuro do Antigravity.
- **Zero Tokens Extras de LLM**: Atualizações da interface usam ferramentas MCP exclusivas do app (`visibility: ["app"]`), invisíveis ao modelo.
- **Privacidade Auditável (*Name-Only*)**: Especificada em [`SECURITY.md`](./SECURITY.md) e validada continuamente por testes automatizados no CI.

---

## Arquitetura

O Agent Radar opera integralmente na sua máquina local, sem tráfego de rede e sem consumo extra de tokens:

```mermaid
flowchart LR
  Hooks["Hooks de Ciclo de Vida (hooks.json)"] --> Observer["Observador Passivo (hooks/observe.mjs)"]
  Observer -->|"Eventos sanitizados Name-Only (buffer 256 KB)"| Events["Telemetria JSONL Local"]
  Transcript["transcript.jsonl Local"] -->|"Leitura incremental de tokens"| Server["Servidor MCP Stdio (dist/server.mjs)"]
  Events --> Server
  Server -->|"Ferramentas MCP app-only (visibility: app)"| UI["Interface Radar no Painel Lateral (dist/app.html)"]
```

## Estrutura do Projeto

```text
agent-radar/
├── .github/
│   ├── workflows/            # CI multi-OS, Release automatizado e deploy no GitHub Pages
│   ├── ISSUE_TEMPLATE/       # Formulários YAML para bugs e sugestões
│   ├── PULL_REQUEST_TEMPLATE.md
│   └── dependabot.yml
├── assets/                   # Logo e prévia SVG animada
├── bin/                      # Instalador CLI npx multiplataforma e launcher POSIX
├── dist/                     # Bundles pré-compilados (servidor MCP e UI HTML autocontida)
├── docs/                     # Simulador bilíngue interativo (GitHub Pages)
├── hooks/                    # Launcher e bundle passivo de observação de hooks
├── scripts/                  # Script de build (esbuild) e sincronização local
├── skills/agent-radar/       # Definição da skill /agent-radar
├── src/                      # Código-fonte TypeScript (hooks, servidor MCP, UI)
├── tests/                    # Testes de sanitização de privacidade, contrato MCP e CLI
├── plugin.json               # Manifesto do plugin Antigravity
├── hooks.json                # Bindings passivos de ciclo de vida
└── mcp_config.json           # Configuração do servidor MCP stdio
```

---

## Desenvolvimento e Build Local

```bash
npm install               # Instala dependências de desenvolvimento e build
npx tsc --noEmit          # Verificação estrita de tipos TypeScript
npm run build             # Recompila dist/ e hooks/observe.mjs
npm test                  # Executa testes de privacidade, contrato MCP e instalador CLI
npm run install:plugin    # Recompila bundles e sincroniza em ~/.gemini/config/plugins/agent-radar/
```

---

## Links do Projeto e Governança

- **Website e Simulador Interativo**: [`https://rooneypinto.github.io/agent-radar/`](https://rooneypinto.github.io/agent-radar/) *(fonte: [`docs/index.html`](./docs/index.html))*
- **Auditoria de Segurança e Privacidade**: [`SECURITY.md`](./SECURITY.md)
- **Guia de Contribuição**: [`CONTRIBUTING.md`](./CONTRIBUTING.md)
- **Código de Conduta**: [`CODE_OF_CONDUCT.md`](./CODE_OF_CONDUCT.md)
- **Roadmap de Implementação**: [`ROADMAP.md`](./ROADMAP.md)
- **Changelog**: [`CHANGELOG.md`](./CHANGELOG.md)

## Créditos e Licença

- *Desenvolvido com agentes do Google Antigravity sob supervisão de [Rooney Pinto](https://github.com/rooneypinto). Implementação clean-room escrita do zero para o Google Antigravity. Conceito inspirado em [alexeyw/lot-map](https://github.com/alexeyw/lot-map) (Licença MIT) para Claude Code.*
- Construído sobre `hooks.json` (`protojson`), telemetria de tokens `transcript.jsonl` e SEP-1865 MCP Apps SDK (`@modelcontextprotocol/ext-apps`).
- Distribuído sob a [Licença MIT](./LICENSE).

---

**Se o Agent Radar ajudar você a entender e depurar suas sessões com agentes de IA, considere dar uma ⭐ no GitHub — e [abrir uma issue](https://github.com/rooneypinto/agent-radar/issues/new/choose) com uma ideia de nova estação, métrica, integração com outro agente ou melhoria de acessibilidade.**
