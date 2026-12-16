# TVzinha Online

Aplicação web responsiva para reprodução de canais de TV ao vivo, filmes, séries e animes, desenvolvida com ES Modules nativos (sem bundler) e hospedada na Cloudflare Pages.

## Principais Funcionalidades

- **Player Unificado:** reprodução adaptativa (.m3u8) com Artplayer e HLS.js, com failover automático de streams.
- **Multi-tela:** layout responsivo otimizado para celular (gestos touch), desktop e Smart TV (navegação por teclado/D-Pad).
- **Edge Functions:** resolução de streams e proxy CORS em unctions/api/ com servidor local espelhado para desenvolvimento.
- **Segurança:** CSP estrita em _headers, Subresource Integrity (SRI) em scripts externos e sanitização de DOM.

## Tecnologias Utilizadas

- HTML5, CSS3 e JavaScript (ES Modules nativos)
- Artplayer + HLS.js
- Cloudflare Pages & Pages Functions
- Python (servidor local de desenvolvimento, versionamento de cache e scripts de validação)
- Node.js (testes automatizados de interface e player)

## Como Executar Localmente

1. **Iniciar o servidor local (espelha as Edge Functions):**
   `ash
   python tools/local_server.py
   `
2. **Abrir no navegador:** acesse http://localhost:8787.
3. **Validar integridade de imports e versão:**
   `ash
   python tools/check_js.py
   python tools/bump_version.py --check
   `

## Autor

Nádson Fraga