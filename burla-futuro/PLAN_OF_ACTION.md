Plano de Ação — "Sala do Futuro" (solução de geração em lote de respostas)

Objetivo
--------
Construir uma solução que gere automaticamente respostas para todas as questões de uma página da plataforma "Sala do Futuro", acionável tanto via extensão de navegador quanto via web app, com backend/API que processa páginas em lote, integra LLM para gerar respostas e respeita segurança e privacidade.

Escopo do MVP
-------------
- Capturar perguntas/itens de uma página (DOM ou via API) e gerar respostas via LLM.
- Dois pontos de entrada: extensão (captura no contexto do usuário) e web app (URL/paste/batch).
- Pipeline: captura → renderização (se necessário) → extração → geração → entrega (download/visualização/export).

Principais possibilidades técnicas (resumo)
-----------------------------------------
- Extensão de navegador (Manifest V3): captura direta do DOM, intercepta fetch/XHR e exporta intercepts.
- Web app + Renderer headless (Playwright): renderiza SPAs, captura XHR server-side, útil para varredura em batch e páginas autenticadas via storage-state.
- Backend API (FastAPI / Node/Express): expõe endpoints /generate, /batch, /status, /auth.
- LLM: OpenAI (API) ou self-hosted LLaMA; opcionalmente embeddings + vector DB para contexto e caching.
- Jobs/Queue: Redis + Bull/Celery para filas de processamento em lote; cache de respostas em Redis.

Arquitetura recomendada (MVP)
----------------------------
- Frontend web: React/Next.js (UI para enviar URLs, ver status, baixar resultados)
- Extensão: content script + injected script + background service worker (captura fetch/XHR e postMessage → background → export JSON)
- Backend: Python FastAPI (endpoints REST) ou Node/Express
- Renderer: Playwright (server-side) para render e intercept de XHR
- LLM: OpenAI API (início) com adaptador para trocar por self-hosted depois
- Storage & queue: Redis para filas e caching
- Observabilidade: logs + Sentry; métricas em Prometheus/Grafana

Componentes e responsabilidades
--------------------------------
- Extensão (dev): injeta script para capturar fetch/XHR, repassa eventos ao background que armazena e exporta JSON (ações: exportar, limpar, filtrar).
- Playwright mapper (Python & Node): automatiza renderização, interceptação de requests, salva JSON com endpoints, corpos e headers.
- API /batch: recebe lista de URLs ou IDs, cria job, devolve job_id; worker pega job, executa Playwright, extrai perguntas e chama LLM para cada item.
- Worker LLM: valida, chunking de prompts, chamada de geração, sanitização de saída, armazenamento no S3/obj store + DB.
- Web UI: upload/list batch, visualizar progresso e download de resultados.

Artefatos já gerados
--------------------
- playwright_map_apis.py (Python)
- playwright_map_apis_node.js (Node)
- manifest.json (extensão)
- injected.js, content_script.js, background.js (extensão)
- extension_sala_do_futuro.zip (compactado)
- open_extension.ps1 (PowerShell helper)
- README.md
- PLAN_OF_ACTION.md (este arquivo)

Fases, tarefas e estimativas
---------------------------
1) Descoberta & definição (1–2 dias)
   - Escolher exemplos de páginas/fluxos; decidir políticas de privacidade; definir volume alvo (páginas/min).
   - Entregar: lista de 3 páginas exemplo + regras de captura.

2) Protótipo técnico (3–5 dias)
   - Implementar pipeline mínimo: Playwright render → extrair perguntas (selectors heurísticos) → chamar LLM → retornar 1 página processada.
   - Validar com páginas públicas sem login.

3) MVP (1–2 semanas)
   - Implementar backend (FastAPI/Express), workers (queue), UI (Next.js) e extensão mínima (capture + export).
   - Autenticação: API keys/JWT para controlar uso.

4) Testes & QA (3–5 dias)
   - Integração, testes de carga leve, testes de segurança (CSP, XSS), revisão legal sobre PII.

5) Deploy (2–4 dias)
   - Hosting: Vercel/Render para frontend; AWS/GCP/Render para backend; Redis managed; S3 para resultados.
   - CI/CD: GitHub Actions build/deploy pipelines.

6) Iteração (contínua)
   - Melhorias: caching por URL, templates de prompt, memória por site, integração vector DB para contexto.

Detalhes técnicos importantes
----------------------------
- Autenticação/Fluxos autenticados: Playwright storageState export é indicado para mapear APIs após login. A extensão captura apenas o que roda no navegador do usuário (respeitar consentimento).
- CSP/Anti-injection: se a injeção for bloqueada, usar chrome.scripting.executeScript ou instruções para instalar extensão com permissões.
- Controle de custos LLM: batching, prompt engineering, truncamento de contexto e caching por hash de pergunta.
- Privacidade/legal: não armazenar ou compartilhar PII sem consentimento; aplicar redaction heurística antes de salvar/exportar.

Como executar os artefatos gerados (comandos)
---------------------------------------------
- Python Playwright:
  python -m venv .venv && .\.venv\Scripts\activate
  pip install playwright
  playwright install
  python playwright_map_apis.py https://saladofuturo.educacao.sp.gov.br/ --max-pages 10 --wait 8
  -- Para sessões autenticadas: capture storageState com Playwright e passe --storage-state path

- Node Playwright:
  npm init -y
  npm i playwright
  node playwright_map_apis_node.js https://saladofuturo.educacao.sp.gov.br/ --max-pages 10 --wait 8

- Extensão (modo desenvolvedor):
  1. Extrair extension_sala_do_futuro.zip ou usar a pasta extension/ no repo
  2. Abra chrome://extensions (ou edge://extensions)
  3. Ative Developer mode → Load unpacked → selecione a pasta
  4. Navegue até o site e clique no ícone da extensão para exportar JSON de intercepts

Observabilidade e métricas
-------------------------
- Métricas iniciais: tempo médio por página, custo por página (tokens), throughput (páginas/min), erros por tipo.
- Logs estruturados e tracing de jobs (job_id) para depuração.

Riscos e mitigações
-------------------
- Latência/custos de LLM: Mitigar com cache e limites por usuário; usar modelos menores para rascunho.
- Bloqueios técnicos (CSP, páginas altamente dinâmicas): usar Playwright para render server-side.
- Regulatório/privacidade: não armazenar PII sem autorização; aplicar redaction e políticas claras.

Critérios de sucesso (MVP)
--------------------------
- Pipeline gera respostas plausíveis para >= 80% das questões em páginas de teste sem intervenção manual.
- Integração extensão + backend funcionando: extensão consegue exportar intercepts; web app processa batch e retorna arquivo com respostas.
- Processamento confiável em 10–50 URLs por hora com custos previsíveis.

Próximos passos imediatos (recomendado)
--------------------------------------
1. Rodar Playwright mapper (node ou python) contra 3 páginas de exemplo e salvar o JSON de endpoints.
2. Carregar a extensão localmente e capturar intercepts em um fluxo de login (se autorizado) — exportar JSON.
3. Definir provedor LLM (OpenAI chave) e configurar variáveis de ambiente para prototype worker.
4. Implementar worker mínimo que: pega uma página renderizada, extrai perguntas (selectores CSS), chama LLM e salva resultados.

Notas finais
-----------
- Artefatos prontos já foram colocados em: C:\Users\RAFAELFERREIRABONFIM\Desktop\burla-futuro
- Posso executar o mapeamento Playwright aqui (Node/Python) e trazer o JSON de endpoints para análise; confirmar se deseja que eu execute agora e se existe uma conta/credencial para flows autenticados.

Contato / próximas interações
----------------------------
Responda com qual item quer avançar agora: executar mapeamento Playwright (público), carregar extensão e capturar intercepts, ou iniciar protótipo backend (worker + LLM).