Sala do Futuro — API mapping toolkit

Conteúdo gerado
- playwright_map_apis.py       (Python Playwright mapper)
- playwright_map_apis_node.js  (Node Playwright mapper)
- playwight_map_apis_node.js  (duplicate name created earlier)
- manifest.json               (extension manifest, ready to use)
- sala_extension_injected.js  (injected page script)
- sala_extension_content_script.js (content script)
- sala_extension_background.js (background service worker)

Instalação e uso — Playwright (Python)
1. python -m venv .venv && .\.venv\Scripts\activate
2. pip install playwright
3. playwright install
4. python playwright_map_apis.py https://saladofuturo.educacao.sp.gov.br/ --max-pages 10 --wait 8
5. Para páginas autenticadas: exporte storageState com Playwright and pass --storage-state path

Instalação e uso — Playwright (Node)
1. npm init -y
2. npm i playwright
3. node playwright_map_apis_node.js https://saladofuturo.educacao.sp.gov.br/ --max-pages 10 --wait 8

Extensão (modo desenvolvedor)
1. Criar pasta de extensão local, ex: C:\path\to\extension\
2. Copiar os seguintes arquivos para a pasta de extensão e renomeá-los como indicado:
   - manifest.json (este arquivo no repositório)
   - sala_extension_injected.js -> injected.js
   - sala_extension_content_script.js -> content_script.js
   - sala_extension_background.js -> background.js
3. Abra Chrome/Edge: chrome://extensions (ou edge://extensions).
4. Ative Developer mode -> Load unpacked -> selecione a pasta da extensão.
5. Navegue para https://saladofuturo.educacao.sp.gov.br/ e clique no ícone da extensão para exportar intercepts (download).

Notas e limitações
- Se o site usar CSP rígido, injecção pode falhar; usar chrome.scripting.executeScript ou executar a extensão com permissões elevadas durante debug.
- Respeitar privacidade e termos: não capture/compartilhe dados pessoais sem autorização.

Precisa que eu crie a pasta de extensão e copie/renomeie automaticamente os arquivos aqui no sistema? Se sim, confirma caminho de destino.