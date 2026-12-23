# Histórico: ReadTube (YouTube em modo leitura)

Projeto pessoal. Este arquivo fica só em `.pessoais\youtube-leitura\`, sem cópia no `C:\04_SAVE` (decisão de 22/12/2026).
Desenho e plano: `DESENHO_ARQUITETURA.md` e `PLANO_IMPLEMENTACAO.md`, na mesma pasta.

---

## Capítulo 1 — Da ideia à versão 0.17, com visual de IDE (22/12/2026)

### 1.1 — Objetivo e decisões

Acompanhar o YouTube lendo, no PC, de forma discreta: mesmos vídeos, sem imagens, com a transcrição no lugar do player e o Gemini do próprio YouTube para perguntas.

| Decisão | Motivo |
|---|---|
| Extensão do Edge sobre o YouTube, e não portal separado | As recomendações da página inicial não têm acesso oficial; na extensão elas já estão na página |
| Usar o Perguntar (Gemini) do YouTube | Dispensa programa local e chave de API. O Claude Code (`claude -p`) fica como alternativa futura |
| Manter o título original do vídeo | Permite achar o vídeo depois |
| Começar sempre desligada (OFF) | Pedido em 0.10; o ícone liga e desliga |
| Subir `version` no `manifest.json` a cada mudança | Permite conferir em `edge://extensions` se a extensão recarregou |
| Nome ReadTube no topo e na aba | Pedido em 0.11 |
| Visual de IDE, tema escuro e texto limpo por padrão | Escolhido depois das prévias `previa-design.html` (Mesa, Revista, Documento) e `previa-codigo.html` |

### 1.2 — Evolução das versões

| Versão | O que entrou |
|---|---|
| 0.1 | Passos 1 a 3: sem imagens; sem player e sem som; botão liga e desliga |
| 0.4 | Leitura da transcrição (ainda só no Console) |
| 0.5 | Transcrição em parágrafos na tela |
| 0.6 | Primeiro visual, estilo Notion |
| 0.7 | Botão "ver o vídeo" |
| 0.8 | Shorts abrem como vídeo normal (`/shorts/ID` → `/watch?v=ID`) |
| 0.9 | Aba com nome e ícone neutros; topo sem logo, microfone, Criar e notificações |
| 0.10 | Começa em OFF |
| 0.11 | Menu lateral reduzido; vídeo sem curtir, inscrever e comentários; nome ReadTube |
| 0.12 | Busca e relacionados em linhas |
| 0.13 | Relacionados escondidos (desfeito na versão seguinte) |
| 0.14 | Relacionados de volta; somem as caixas vazias das thumbnails |
| 0.15 | Moldura de IDE: busca, ícones, explorador, abas, barra de status e tema |
| 0.16 | Listas como código numerado, com canal, data e duração; vídeos no explorador |
| 0.17 | Vídeo aberto como arquivo; Perguntar em painel fixo à direita; recomendações no explorador |

As versões 0.2 e 0.3 não existiram no `manifest.json`: a numeração por mudança começou na 0.4.

### 1.3 — Problemas encontrados e solução

| Problema | Causa | Solução |
|---|---|---|
| Ao desligar, o vídeo pausava (`Unmuting failed`) | O Edge bloqueia devolver o som sem interação com a página | Só devolver o som de vídeos silenciados pela extensão (0.5) |
| Reabrir o mesmo vídeo poderia dar "sem transcrição" | O texto igual era tratado como sobra do vídeo anterior | Comparar também o ID do vídeo (0.5) |
| Ao desligar, o tema do YouTube ficava misturado | A extensão força o atributo `dark` | Recarregar a página ao ligar ou desligar (0.15) |
| A página abria rolada para o meio do texto | Abrir o painel da transcrição rola a página | Guardar e devolver a posição (0.15) |
| O player invadia a coluna da direita | Tamanho calculado para o layout original | Player na largura toda (0.15) e coluna direita fixa (0.17) |
| O destaque do arquivo aberto sumia no explorador | A atualização das pastas apagava também o dos arquivos | Limitar o seletor às pastas, `#yl-lado > a` (0.16) |
| Abrir um Short mudava o nome da lista para "shorts" | O endereço do Short era lido antes da troca | Ignorar `/shorts/` ao atualizar a aba (0.16) |
| Parágrafos cortados no meio da frase | A quebra usava os trechos da legenda | Quebrar no fim de frase, entre 400 e 900 letras (0.17) |
| Descrição incompleta | O YouTube só carrega o resto ao expandir | Acionar o "mais" uma vez por vídeo (0.17) |

**Cuidado ao mexer:** o bloco original do vídeo (`ytd-watch-metadata`) é escondido com `visibility: hidden`, e não com `display: none`. Sem largura, o YouTube pode recolher os botões para o "..." e o Perguntar deixar de ser encontrado.

### 1.4 — Como foi testado

- Até a 0.14, cada versão foi testada pelo João no Edge, com a conta dele.
- Da 0.15 em diante, antes da entrega, também houve teste automático no YouTube real, num Edge separado, com perfil temporário e sem login: busca, canal, vídeo, rolagem infinita, voltar, Shorts, temas e desligar.
- Sem login não aparecem as recomendações da conta, Inscrições, Histórico nem o Perguntar. Nesses pontos vale o teste do João, que aprovou a 0.15, a 0.16 e a 0.17.

### 1.5 — Código completo da 0.17

Pasta `.pessoais\youtube-leitura\extensao\`. Os arquivos são todos novos deste projeto. O código das versões 0.14 e 0.16 está em `backup\`.

#### `manifest.json` (declaração da extensão)

```json
{
  "manifest_version": 3,
  "name": "YouTube Leitura",
  "version": "0.17",
  "permissions": ["storage"],
  "action": { "default_title": "Modo leitura" },
  "background": { "service_worker": "fundo.js" },
  "content_scripts": [{
    "matches": ["https://www.youtube.com/*"],
    "js": ["pagina.js", "ide.js", "listas.js", "arquivo.js"],
    "css": ["leitura.css", "ide.css", "listas.css", "arquivo.css"],
    "run_at": "document_start"
  }]
}
```

#### `fundo.js` (começa em OFF e trata o clique no ícone)

```js
// padrão desligado: ao instalar, recarregar ou abrir o navegador
async function desligar() {
  await chrome.storage.local.set({ ligado: false });
  chrome.action.setBadgeText({ text: 'OFF' });
}
chrome.runtime.onInstalled.addListener(desligar);
chrome.runtime.onStartup.addListener(desligar);

chrome.action.onClicked.addListener(async () => {
  const { ligado = false } = await chrome.storage.local.get('ligado');
  await chrome.storage.local.set({ ligado: !ligado });
  chrome.action.setBadgeText({ text: ligado ? 'OFF' : '' });
});
```

#### `pagina.js` (player, som, aba do navegador, transcrição e Shorts)

```js
const raiz = document.documentElement;
let ligado = true;
let liberado = false;   // usuário pediu para ver este vídeo

function calar(e) {
  if (ligado && !liberado && e.target instanceof HTMLMediaElement) {
    if (!e.target.muted) e.target.dataset.ylCalado = '1';   // fomos nós que tiramos o som
    e.target.muted = true;
    e.target.pause();
  }
}
document.addEventListener('play', calar, true);
document.addEventListener('playing', calar, true);

// aba do navegador: nome neutro e ícone de página
const TITULO = 'ReadTube';
const ICONE = 'data:image/svg+xml,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16">' +
  '<path fill="#fff" stroke="#555" d="M3 1.5h7l3 3v10H3z"/>' +
  '<path stroke="#555" d="M5 7h6M5 9.5h6M5 12h4"/></svg>');
let tituloReal = '';

function disfarcarAba() {
  if (ligado && document.title !== TITULO) {
    tituloReal = document.title;
    document.dispatchEvent(new Event('yl-titulo'));   // a aba da IDE mostra o título
    document.title = TITULO;
  } else if (!ligado && document.title === TITULO && tituloReal) {
    document.title = tituloReal;
  }
  document.querySelectorAll('link[rel*="icon"]').forEach(l => {
    if (ligado && l.getAttribute('href') !== ICONE) {
      l.dataset.ylHref = l.getAttribute('href');
      l.setAttribute('href', ICONE);
    } else if (!ligado && l.dataset.ylHref) {
      l.setAttribute('href', l.dataset.ylHref);
      delete l.dataset.ylHref;
    }
  });
}

// o YouTube troca o título a cada página: vigia e troca de volta
function vigiarAba() {
  new MutationObserver(disfarcarAba).observe(document.head, {
    childList: true, subtree: true, characterData: true,
    attributes: true, attributeFilter: ['href']
  });
  disfarcarAba();
}

function aplicarEstado(valor) {
  ligado = valor;
  raiz.classList.toggle('yl-off', !ligado);
  disfarcarAba();
  if (!ligado) document.querySelectorAll('video[data-yl-calado]').forEach(v => {
    v.muted = false;
    delete v.dataset.ylCalado;
  });
}
const pronto = new Promise(ok => chrome.storage.local.get({ ligado: false }, r => {
  aplicarEstado(r.ligado);
  ok();
}));
pronto.then(() => {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', vigiarAba);
  else vigiarAba();
});
// recarrega ao ligar ou desligar: assim o tema, o player e o texto entram sempre inteiros
chrome.storage.onChanged.addListener(m => { if (m.ligado) location.reload(); });

const SEG = 'ytd-transcript-segment-renderer .segment-text, transcript-segment-view-model span[role="text"]';
let ultimoTexto = '';
let ultimoVideo = '';

const pausa = ms => new Promise(ok => setTimeout(ok, ms));

async function esperar(buscar, ms = 10000) {
  for (let t = 0; t < ms; t += 250) {
    const achado = buscar();
    if (achado) return achado;
    await pausa(250);
  }
  return null;
}

async function lerTranscricao() {
  const botao = await esperar(() =>
    document.querySelector('ytd-video-description-transcript-section-renderer button'));
  if (!botao) return null;
  const altura = scrollY;
  botao.click();
  const video = new URLSearchParams(location.search).get('v');
  const trechos = await esperar(() => {
    const t = [...document.querySelectorAll(SEG)].map(e => e.textContent.trim()).filter(Boolean);
    // ignora o texto que sobrou de outro vídeo; reabrir o mesmo vídeo vale
    return t.length && (video === ultimoVideo || t.join(' ') !== ultimoTexto) ? t : null;
  });
  if (!trechos) return null;
  ultimoTexto = trechos.join(' ');
  ultimoVideo = video;
  document.querySelector(SEG)?.closest('ytd-engagement-panel-section-list-renderer')
    ?.querySelector('#visibility-button button')?.click();
  scrollTo(0, altura);   // abrir a transcrição rola a página
  return trechos;
}

// quebra no fim de uma frase, entre 400 e 900 letras; sem pontuação, quebra perto de 700
function emParagrafos(trechos) {
  const paragrafos = [];
  let resto = limpar(trechos.join(' '));
  while (resto.length > 900) {
    const frase = resto.slice(400, 900).search(/[.!?…]\s/);
    const corte = frase >= 0 ? 401 + frase : resto.lastIndexOf(' ', 700);
    paragrafos.push(resto.slice(0, corte).trim());
    resto = resto.slice(corte).trim();
  }
  if (resto) paragrafos.push(resto);
  return paragrafos;
}

function novo(tag, texto) {
  const e = document.createElement(tag);
  e.textContent = texto;
  return e;
}

async function criarCaixa() {
  const meta = await esperar(() => document.querySelector('ytd-watch-flexy #below ytd-watch-metadata'), 30000);
  document.getElementById('yl-caixa')?.remove();
  const caixa = criar('div', 'yl-caixa');
  meta?.after(caixa);
}

// a tela de Shorts não tem transcrição: abre o mesmo vídeo na tela normal
function tratarShorts() {
  const m = location.pathname.match(/^\/shorts\/([\w-]+)/);
  if (ligado && m) location.replace('/watch?v=' + m[1]);
  return Boolean(m);
}

async function aoNavegar() {
  await pronto;   // só decide depois de saber se o modo leitura está ligado
  if (tratarShorts() && ligado) return;
  // um vídeo liberado não pode seguir tocando escondido depois que se sai dele
  if (liberado && ligado) document.querySelectorAll('video').forEach(v => {
    v.dataset.ylCalado = '1';
    v.muted = true;
    v.pause();
  });
  liberado = false;
  raiz.classList.remove('yl-ver', 'yl-lendo');
  document.getElementById('yl-caixa')?.remove();
  leitura = null;
  if (!ligado || location.pathname !== '/watch') return;
  const endereco = location.href;
  await criarCaixa();
  if (location.href !== endereco) return;   // já trocou de vídeo
  desenharArquivo();
  raiz.classList.add('yl-lendo');   // o painel da transcrição abre e fecha sem aparecer
  const trechos = await lerTranscricao();
  if (location.href !== endereco) return;
  raiz.classList.remove('yl-lendo');
  leitura = { estado: trechos ? 'pronto' : 'sem', trechos };
  desenharArquivo();
}
document.addEventListener('yt-navigate-finish', aoNavegar);
```

#### `ide.js` (moldura da IDE e tema)

```js
// moldura de IDE em volta do YouTube: topo com busca, ícones, explorador, abas e barra de status
const LUGARES = [
  { rota: '/', nome: 'inicio', dica: 'Início', desenho: ['M8 3h8l4 4v11H8z', 'M4 7v14h12'] },
  { rota: '/feed/subscriptions', nome: 'inscricoes', dica: 'Inscrições',
    desenho: ['M6 3a2.5 2.5 0 1 0 .01 0z', 'M6 17a2.5 2.5 0 1 0 .01 0z', 'M18 6a2.5 2.5 0 1 0 .01 0z', 'M6 8v9M18 11c0 4-12 2-12 6'] },
  { rota: '/feed/history', nome: 'historico', dica: 'Histórico', desenho: ['M12 3.5a8.5 8.5 0 1 0 .01 0z', 'M12 7v5l3.5 2'] }
];
let tema = 'escuro';
// última lista visitada; guardada na guia porque o YouTube às vezes recarrega a página
let aba = JSON.parse(sessionStorage.getItem('yl-aba') || 'null') || { nome: 'inicio', rota: '/' };

function criar(tag, id, ...filhos) {
  const e = document.createElement(tag);
  if (id) e.id = id;
  e.append(...filhos);
  return e;
}

function icone(tracos) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  tracos.forEach(d => {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', d);
    svg.append(p);
  });
  return svg;
}

// usa o link do próprio YouTube quando existe, para trocar de página sem recarregar
function linkPara(rota, ...conteudo) {
  const a = criar('a', '', ...conteudo);
  a.href = rota;
  a.addEventListener('click', e => {
    if (e.ctrlKey || e.shiftKey || e.metaKey) return;
    const original = document.querySelector(
      `ytd-guide-entry-renderer a[href="${CSS.escape(a.getAttribute('href'))}"], ` +
      `ytd-mini-guide-entry-renderer a[href="${CSS.escape(a.getAttribute('href'))}"]`);
    if (original) { e.preventDefault(); original.click(); }
  });
  return a;
}

function montarIde() {
  if (document.getElementById('yl-ide')) return;

  const campo = criar('input', 'yl-busca');
  campo.type = 'search';
  campo.placeholder = 'Buscar em ReadTube';
  campo.setAttribute('aria-label', 'Buscar');
  campo.addEventListener('keydown', e => e.stopPropagation());   // não aciona atalhos do YouTube
  const busca = criar('form', '', campo);
  busca.addEventListener('submit', e => {
    e.preventDefault();
    const q = campo.value.trim();
    if (q) location.assign('/results?search_query=' + encodeURIComponent(q));
  });
  const menu = criar('div', 'yl-menu', ...['Arquivo', 'Editar', 'Exibir'].map(t => novo('span', t)));
  menu.setAttribute('aria-hidden', 'true');

  const icones = criar('nav', 'yl-icones', ...LUGARES.map(l => {
    const a = linkPara(l.rota, icone(l.desenho));
    a.title = l.dica;
    a.setAttribute('aria-label', l.dica);
    return a;
  }));
  const lado = criar('nav', 'yl-lado', novo('h2', 'ReadTube'), ...LUGARES.map(l => linkPara(l.rota, l.nome)));

  const trocarTema = novo('button', '');
  trocarTema.id = 'yl-tema';
  trocarTema.title = 'Trocar entre tema escuro e claro';
  trocarTema.onclick = () => chrome.storage.local.set({ tema: tema === 'escuro' ? 'claro' : 'escuro' });

  const lingua = novo('button', '');
  lingua.id = 'yl-lingua';
  lingua.title = 'Alternar entre texto limpo e texto como código';
  lingua.onclick = () => chrome.storage.local.set({ texto: texto === 'codigo' ? 'limpo' : 'codigo' });
  const perguntar = novo('button', 'Perguntar');
  perguntar.id = 'yl-perguntar';
  perguntar.onclick = abrirPerguntar;
  const ver = novo('button', '');
  ver.id = 'yl-ver';
  ver.onclick = alternarVideo;

  raiz.append(criar('div', 'yl-ide',
    criar('header', 'yl-topo', menu, busca),
    icones, lado,
    criar('div', 'yl-abas', linkPara('/'), novo('span', ''), criar('div', 'yl-acoes', perguntar, ver)),
    criar('div', 'yl-caminho'),
    criar('footer', 'yl-status', novo('span', 'main'), novo('span', '0 erros'), trocarTema,
      novo('span', 'UTF-8'), lingua)));
}

function atualizarIde() {
  if (!ligado || !document.getElementById('yl-ide')) return;
  const rota = location.pathname;
  if (rota.startsWith('/shorts/')) return;   // vai abrir como vídeo normal
  const lugar = LUGARES.find(l => l.rota === rota);
  const video = rota === '/watch';
  const titulo = tituloReal.replace(/^\(\d+\)\s*/, '').replace(/\s*-\s*YouTube$/, '');

  if (lugar) aba = { nome: lugar.nome, rota };
  else if (rota === '/results') aba = { nome: 'busca', rota: rota + location.search };
  else if (!video) aba = { nome: decodeURIComponent(rota.split('/')[1] || 'pagina').replace(/^@/, ''), rota };

  sessionStorage.setItem('yl-aba', JSON.stringify(aba));

  document.getElementById('yl-busca').value = new URLSearchParams(location.search).get('search_query') || '';
  document.querySelectorAll('#yl-icones a, #yl-lado > a').forEach(a =>
    a.classList.toggle('ativo', a.getAttribute('href') === aba.rota));

  const [lista, arquivo] = document.getElementById('yl-abas').children;
  lista.textContent = aba.nome + '.ts';
  lista.href = aba.rota;
  lista.classList.toggle('ativa', !video);
  arquivo.textContent = titulo + extensaoDoArquivo();
  arquivo.title = titulo;
  arquivo.classList.toggle('ativa', video);
  arquivo.hidden = !video || !titulo;
  document.getElementById('yl-caminho').textContent =
    video ? `ReadTube › ${aba.nome} › ${titulo}${extensaoDoArquivo()}` : `ReadTube › ${aba.nome}.ts`;
  document.getElementById('yl-acoes').hidden = !video;
  document.getElementById('yl-ver').textContent = liberado ? '■ Fechar o vídeo' : '▶ Ver o vídeo';
  const lingua = document.getElementById('yl-lingua');
  lingua.textContent = video && texto === 'limpo' ? 'Markdown' : 'TypeScript';
  lingua.disabled = !video;
  document.getElementById('yl-tema').textContent = 'Tema: ' + tema;
}

function aplicarTema() {
  if (ligado) raiz.toggleAttribute('dark', tema === 'escuro');
}

function aplicarIde() {
  aplicarTema();
  if (ligado) { montarIde(); atualizarIde(); }
}

pronto.then(() => chrome.storage.local.get({ tema: 'escuro' }, r => {
  tema = r.tema;
  aplicarIde();
  // o YouTube pode mexer no próprio tema depois de carregar
  new MutationObserver(aplicarTema).observe(raiz, { attributes: true, attributeFilter: ['dark'] });
}));
chrome.storage.onChanged.addListener(m => {
  if (m.tema) { tema = m.tema.newValue; aplicarIde(); }
});
document.addEventListener('yt-navigate-finish', atualizarIde);
document.addEventListener('yl-titulo', atualizarIde);
```

#### `listas.js` (listas como código e explorador)

```js
// listas como código: cada vídeo ganha uma linha própria dentro do item do YouTube, que fica escondido
const ITENS = ['ytd-rich-item-renderer', 'ytd-video-renderer', 'ytd-grid-video-renderer', 'ytd-playlist-video-renderer',
  'ytd-playlist-renderer', 'ytd-channel-renderer', 'yt-lockup-view-model',
  'ytm-shorts-lockup-view-model-v2', 'ytm-shorts-lockup-view-model'].join(',');
const TITULOS = ['#video-title', 'h3[title]', 'h3 a', 'h3', '#channel-title #text'];
const DADOS = ['ytd-channel-name #text', '#metadata-line .inline-metadata-item', '#metadata-line > span', '#video-info span',
  '.ytContentMetadataViewModelMetadataText'].join(',');
const EXIBICOES = /visualiza|views|assistindo|^[\d.,]+\s*(mil|mi|bi|k|m|b)?$/i;
const NOTAS = {
  inicio: 'recomendados para você',
  inscricoes: 'novidades dos canais que você segue',
  historico: 'o que você já abriu'
};
// vídeos da última lista, mostrados no explorador também enquanto se lê um deles
let arquivos = JSON.parse(sessionStorage.getItem('yl-arquivos') || '[]');

const limpar = t => (t || '').replace(/\s+/g, ' ').trim();

function lerItem(item) {
  let titulo = '';
  for (const s of TITULOS) {
    const e = item.querySelector(s);
    titulo = limpar(e?.getAttribute('title') || e?.textContent);
    if (titulo) break;
  }
  const link = item.querySelector('a#video-title, a#video-title-link, h3 a[href], a#main-link, a[href^="/watch"], a[href^="/shorts/"]');
  if (!titulo || !link) return null;

  const dados = new Set();
  item.querySelectorAll(DADOS).forEach(e => {
    const t = limpar(e.textContent);
    if (/[\p{L}\d]/u.test(t) && !EXIBICOES.test(t) && !EXIBICOES.test(e.getAttribute('aria-label') || '')) dados.add(t);
  });
  [...dados].slice(3).forEach(t => dados.delete(t));   // playlist traz a lista de aulas junto
  const href = link.getAttribute('href');
  if (href.startsWith('/shorts/')) dados.add('short');
  if (item.matches('ytd-channel-renderer')) { dados.clear(); dados.add('canal'); }
  const duracao = [...item.querySelectorAll('.ytBadgeShapeText')].map(e => limpar(e.textContent)).find(t => /^\d+(:\d+)+$/.test(t));
  if (duracao) dados.add(duracao);
  return { titulo, href, link, nota: [...dados].join(', ') };
}

function parte(classe, texto) {
  const s = novo('span', texto);
  s.className = classe;
  return s;
}

function marcarItem(item) {
  const d = lerItem(item);
  let linha = item.querySelector(':scope > .yl-linha');
  if (!d) { linha?.remove(); return null; }
  const chave = d.href + '|' + d.titulo + '|' + d.nota;
  if (linha?.dataset.chave !== chave) {
    linha?.remove();
    linha = criar('a', '', parte('yl-s', JSON.stringify(d.titulo)), ',');
    if (d.nota) linha.append(parte('yl-c', '  // ' + d.nota));
    linha.className = 'yl-linha';
    linha.href = d.href;
    linha.dataset.chave = chave;
    item.append(linha);
  }
  linha.onclick = e => abrirOriginal(e, d.link);
  return d;
}

// o clique vai para o link do YouTube, que troca de página sem recarregar
function abrirOriginal(e, link) {
  if (e.ctrlKey || e.shiftKey || e.metaKey || !link?.isConnected) return;
  e.preventDefault();
  e.stopPropagation();
  link.click();
}

function porCabecalho(pagina) {
  const lista = pagina.querySelector('ytd-rich-grid-renderer > #contents, ytd-section-list-renderer > #contents');
  if (!lista) return;
  let c = pagina.querySelector('.yl-cabeca');
  if (c?.nextElementSibling !== lista) {
    c?.remove();
    c = criar('div');
    c.className = 'yl-cabeca';
    lista.before(c);
  }
  const busca = new URLSearchParams(location.search).get('search_query');
  const nota = busca ? 'resultados para ' + JSON.stringify(busca) : NOTAS[aba.nome];
  const chave = aba.nome + '|' + nota;
  if (c.dataset.chave === chave) return;
  c.dataset.chave = chave;
  const linhas = [];
  if (nota) linhas.push(criar('div', '', parte('yl-c', '// ' + nota)));
  linhas.push(criar('div', '', parte('yl-k', 'export const '), parte('yl-n', aba.nome.replace(/[^\p{L}\d_]/gu, '_')), ' = ['));
  linhas.forEach(l => l.className = 'yl-linha');
  c.replaceChildren(...linhas);
}

function mostrarArquivos() {
  const lado = document.getElementById('yl-lado');
  if (!lado) return;
  let caixa = document.getElementById('yl-arquivos');
  if (!caixa) {
    caixa = criar('div', 'yl-arquivos');
    const extra = linkPara('/');
    extra.id = 'yl-extra';
    lado.append(extra);
  }
  const extra = document.getElementById('yl-extra');
  const pasta = [...lado.querySelectorAll(':scope > a:not(#yl-extra)')].find(a => a.getAttribute('href') === aba.rota);
  extra.hidden = Boolean(pasta);
  if (!pasta) { extra.textContent = aba.nome; extra.href = aba.rota; extra.classList.add('ativo'); }
  const atual = new URLSearchParams(location.search).get('v');
  (pasta || extra).after(caixa);
  caixa.replaceChildren(...arquivos.map(d => {
    const a = novo('a', d.titulo);
    a.href = d.href;
    a.title = d.titulo;
    a.onclick = e => abrirOriginal(e, d.link);
    a.classList.toggle('ativo', Boolean(atual) && d.href.includes(atual));
    return a;
  }));
}

function atualizarListas() {
  if (!ligado) return;
  const pagina = document.querySelector('ytd-page-manager > [role="main"]:not([hidden])');
  if (location.pathname === '/watch') { mostrarRecomendados(); desenharArquivo(); return; }
  if (!pagina) return;
  porCabecalho(pagina);
  const achados = [...pagina.querySelectorAll(ITENS)]
    .filter(i => !i.parentElement.closest(ITENS) && !i.closest('ytd-ad-slot-renderer'))
    .map(marcarItem).filter(Boolean)
    .filter((d, i, todos) => todos.findIndex(x => x.href === d.href) === i).slice(0, 60);
  if (achados.map(d => d.href).join() === arquivos.map(d => d.href).join() && arquivos.every(d => d.link?.isConnected)) return;
  arquivos = achados;
  sessionStorage.setItem('yl-arquivos', JSON.stringify(arquivos.map(({ titulo, href }) => ({ titulo, href }))));
  mostrarArquivos();
}

let listaAgendada = 0;
function agendarListas() {
  if (listaAgendada) return;
  listaAgendada = setTimeout(() => { listaAgendada = 0; atualizarListas(); }, 60);
}

pronto.then(async () => {
  if (!ligado) return;
  const paginas = await esperar(() => document.querySelector('ytd-page-manager'), 30000);
  if (paginas) new MutationObserver(agendarListas).observe(paginas, { childList: true, subtree: true, characterData: true });
  agendarListas();
});
document.addEventListener('yt-navigate-finish', () => { mostrarArquivos(); agendarListas(); });
```

#### `arquivo.js` (vídeo aberto como arquivo, Perguntar e recomendados)

```js
// vídeo aberto como arquivo: título, canal, transcrição e descrição em linhas numeradas
let texto = 'limpo';      // 'limpo' (Markdown) ou 'codigo' (TypeScript)
let leitura = null;       // { estado: 'lendo' | 'pronto' | 'sem', trechos }
let desenhado = '';
let recomendadosAbertos = true;

const extensaoDoArquivo = () => texto === 'codigo' ? '.ts' : '.md';

function dadosDoVideo() {
  const m = document.querySelector('ytd-watch-flexy ytd-watch-metadata');
  if (!m) return null;
  const canal = m.querySelector('ytd-channel-name a');
  const quando = [...m.querySelectorAll('ytd-watch-info-text span, #info span')].map(e => limpar(e.textContent))
    .find(t => /^(há |transmiti|estre|ao vivo|\d{1,2} de )/i.test(t)) || '';
  // recolhida, vale só o começo; o resto pode ser sobra do vídeo anterior
  const caixaDescricao = m.querySelector('#description-inline-expander');
  const descricao = caixaDescricao?.hasAttribute('is-expanded')
    ? [...caixaDescricao.querySelectorAll('yt-attributed-string')].sort((a, b) => b.textContent.length - a.textContent.length)[0]
    : caixaDescricao?.querySelector('#snippet-text');
  const links = {};
  descricao?.querySelectorAll('a').forEach(a => { links[limpar(a.textContent)] = a.href; });
  return {
    titulo: limpar(m.querySelector('h1')?.textContent),
    canal: limpar(canal?.textContent), canalHref: canal?.getAttribute('href') || '',
    quando, descricao: descricao?.textContent.trim() || '', links
  };
}

function quebrar(t, max) {
  const linhas = [];
  let atual = '';
  for (const p of t.split(/\s+/).filter(Boolean)) {
    if (atual && atual.length + 1 + p.length > max) { linhas.push(atual); atual = p; }
    else atual += (atual ? ' ' : '') + p;
  }
  linhas.push(atual);
  return linhas;
}

function linha(...partes) {
  const l = criar('div', '', ...partes);
  l.className = 'yl-linha';
  return l;
}

function comLinks(t, links, classe) {
  return t.split(/(\s+)/).map(p => {
    const href = links[p] || (/^https?:\/\/[^…]+$/.test(p) && !p.endsWith('...') ? p : '');
    if (!href) return parte(classe, p);
    const a = novo('a', p);
    a.href = href;
    a.target = '_blank';
    a.rel = 'noopener';
    return a;
  });
}

function linkDoCanal(d, classe) {
  if (!d.canalHref) return parte(classe, d.canal);
  const a = novo('a', d.canal);
  a.href = d.canalHref;
  a.onclick = e => abrirOriginal(e, document.querySelector('ytd-watch-flexy ytd-watch-metadata ytd-channel-name a'));
  return a;
}

function montarLinhas(d, max) {
  const cod = texto === 'codigo';
  const vazia = () => linha('');
  const L = [];
  if (cod) {
    const constante = (nome, valor) => linha(parte('yl-k', 'const '), parte('yl-n', nome), ' = ', valor, ';');
    L.push(constante('titulo', parte('yl-s', JSON.stringify(d.titulo))));
    if (d.canal) L.push(constante('canal', criar('span', '', parte('yl-s', '"'), linkDoCanal(d, 'yl-s'), parte('yl-s', '"'))));
    if (d.quando) L.push(constante('publicado', parte('yl-s', JSON.stringify(d.quando))));
  } else {
    quebrar('# ' + d.titulo, max).forEach(t => L.push(linha(parte('yl-t', t))));
    L.push(vazia());
    if (d.canal) L.push(linha(parte('yl-c', '> '), linkDoCanal(d, 'yl-c'), parte('yl-c', d.quando ? ', ' + d.quando : '')));
  }
  L.push(vazia());

  const bloco = (linhas, links) => {
    if (cod) L.push(linha(parte('yl-c', '/**')));
    linhas.forEach(t => L.push(linha(parte('yl-c', cod ? ' * ' : ''), ...(links ? comLinks(t, links, cod ? 'yl-c' : '') : [parte(cod ? 'yl-c' : '', t)]))));
    if (cod) L.push(linha(parte('yl-c', ' */')));
    L.push(vazia());
  };
  const largura = cod ? max - 3 : max;
  if (leitura?.estado === 'pronto') emParagrafos(leitura.trechos).forEach(p => bloco(quebrar(p, largura)));
  else if (leitura?.estado === 'sem') bloco(quebrar('Este vídeo não tem transcrição disponível. Use ▶ Ver o vídeo, no alto, ou leia a descrição abaixo.', largura));
  else bloco(['Lendo a transcrição...']);

  if (d.descricao) {
    if (!cod) L.push(linha(parte('yl-t', '## Descrição')), vazia());
    bloco([...(cod ? ['Descrição', ''] : []), ...d.descricao.split('\n').flatMap(t => quebrar(t, largura))], d.links);
  }
  return L;
}

const regua = document.createElement('canvas').getContext('2d');
function colunas(caixa) {
  regua.font = '14.5px "Cascadia Code", "Cascadia Mono", Consolas, monospace';
  return Math.max(30, Math.min(100, Math.floor((caixa.clientWidth - 100) / regua.measureText('x').width)));
}

function desenharArquivo() {
  const caixa = document.getElementById('yl-caixa');
  const d = caixa && dadosDoVideo();
  if (!d?.titulo) return;
  const max = colunas(caixa);
  const chave = JSON.stringify([d.titulo, d.canal, d.quando, d.descricao, max, texto, leitura?.estado, leitura?.trechos?.length, location.search]);
  if (chave === desenhado && caixa.childElementCount) return;
  desenhado = chave;
  caixa.replaceChildren(...montarLinhas(d, max));
}

// ▶ Ver o vídeo / ■ Fechar o vídeo
function alternarVideo() {
  liberado = !liberado;
  raiz.classList.toggle('yl-ver', liberado);
  scrollTo(0, 0);
  window.dispatchEvent(new Event('resize'));   // o player recalcula o tamanho
  const v = document.querySelector('#movie_player video') || document.querySelector('video');
  if (v && liberado) { v.muted = false; delete v.dataset.ylCalado; v.play(); }
  else if (v) v.pause();
  atualizarIde();
}

// o botão da IDE aciona o Perguntar do YouTube; se ele não estiver à vista, mostra a barra original
function abrirPerguntar() {
  const rotulo = b => limpar(b.getAttribute('aria-label') || b.textContent);
  const original = [...document.querySelectorAll('ytd-watch-flexy button')]
    .find(b => !b.closest('#secondary') && /^(pergunt|ask\b)/i.test(rotulo(b)));
  if (!original) { raiz.classList.toggle('yl-original'); scrollTo(0, 0); return; }
  const altura = scrollY;
  raiz.classList.remove('yl-lendo');
  original.click();
  setTimeout(() => scrollTo(0, altura), 300);
}

// pede ao YouTube a descrição completa, uma vez por vídeo
let descricaoAberta = '';
function abrirDescricao() {
  if (leitura === null || descricaoAberta === location.search) return;
  const mais = document.querySelector('ytd-watch-flexy #description-inline-expander[show-expand-button]:not([is-expanded]) tp-yt-paper-button#expand');
  if (mais) { descricaoAberta = location.search; mais.click(); }
}

// a coluna direita só aparece quando há um painel aberto nela (Perguntar, chat, playlist)
function conferirPainel() {
  const dentro = location.pathname === '/watch' && !raiz.classList.contains('yl-lendo') &&
    document.querySelector('ytd-watch-flexy #secondary-inner');
  const aberto = Boolean(dentro) && [...dentro.children].some(e => e.id !== 'related' && e.offsetHeight > 60);
  if (raiz.classList.contains('yl-painel') !== aberto) raiz.classList.toggle('yl-painel', aberto);
  if (location.pathname === '/watch') abrirDescricao();
  desenharArquivo();
}

function mostrarRecomendados() {
  const lado = document.getElementById('yl-lado');
  if (!lado) return;
  let caixa = document.getElementById('yl-recomendados');
  if (!caixa) {
    const pasta = novo('button', 'recomendados');
    pasta.onclick = () => { recomendadosAbertos = !recomendadosAbertos; mostrarRecomendados(); };
    caixa = criar('div', 'yl-recomendados', pasta, criar('div'));
    lado.querySelector('h2').after(caixa);
  }
  const itens = location.pathname !== '/watch' ? [] :
    [...document.querySelectorAll('ytd-watch-next-secondary-results-renderer :is(yt-lockup-view-model, ytd-compact-video-renderer)')]
      .map(lerItem).filter(Boolean);
  caixa.hidden = !itens.length;
  const [pasta, lista] = caixa.children;
  pasta.classList.toggle('aberta', recomendadosAbertos);
  pasta.setAttribute('aria-expanded', recomendadosAbertos);
  lista.hidden = !recomendadosAbertos;
  const chave = itens.map(d => d.href + d.titulo).join('|');
  if (lista.dataset.chave === chave) return;
  lista.dataset.chave = chave;
  lista.replaceChildren(...itens.map(d => {
    const a = novo('a', d.titulo);
    a.href = d.href;
    a.title = d.titulo + (d.nota ? '\n' + d.nota : '');
    a.onclick = e => abrirOriginal(e, d.link);
    return a;
  }));
}

pronto.then(() => chrome.storage.local.get({ texto: 'limpo' }, r => {
  texto = r.texto;
  if (!ligado) return;
  atualizarIde();
  setInterval(conferirPainel, 300);
}));
chrome.storage.onChanged.addListener(m => {
  if (m.texto) { texto = m.texto.newValue; atualizarIde(); desenharArquivo(); }
});
document.addEventListener('yt-navigate-finish', () => { raiz.classList.remove('yl-original'); mostrarRecomendados(); });
```

#### `leitura.css` (esconde imagens, player e anúncios)

```css
/* imagens: thumbnails, avatares, banners, prévias */
html:not(.yl-off) img,
html:not(.yl-off) yt-image,
html:not(.yl-off) yt-avatar-shape,
html:not(.yl-off) ytd-thumbnail,
html:not(.yl-off) yt-thumbnail-view-model,
html:not(.yl-off) yt-collection-thumbnail-view-model,
html:not(.yl-off) ytd-video-preview,
html:not(.yl-off) ytd-moving-thumbnail-renderer,
html:not(.yl-off) ytd-miniplayer { display: none !important; }

/* player */
html:not(.yl-off):not(.yl-ver) video,
html:not(.yl-off):not(.yl-ver) #player,
html:not(.yl-off):not(.yl-ver) #full-bleed-container { display: none !important; }

/* fonte */
html:not(.yl-off) ytd-app,
html:not(.yl-off) ytd-app *:not(.yl-linha, .yl-linha *) { font-family: ui-sans-serif, "Segoe UI", sans-serif !important; }

/* vídeo aberto: sem comentários e loja */
html:not(.yl-off) ytd-merch-shelf-renderer,
html:not(.yl-off) ytd-comments { display: none !important; }

/* coluna da direita no vídeo: sem anúncios */
html:not(.yl-off) ytd-watch-flexy #player-ads,
html:not(.yl-off) ytd-watch-flexy ytd-ad-slot-renderer { display: none !important; }

/* caixas vazias onde ficavam as thumbnails: some o quadro inteiro, fica só o texto */
html:not(.yl-off) a:has(yt-thumbnail-view-model),
html:not(.yl-off) a:has(yt-collection-thumbnail-view-model),
html:not(.yl-off) a:has(> ytd-thumbnail),
html:not(.yl-off) [class*="content-image"],
html:not(.yl-off) [class*="ContentImage"],
html:not(.yl-off) [class*="ThumbnailContainer"],
html:not(.yl-off) [class*="thumbnail-container"],
html:not(.yl-off) ytd-playlist-thumbnail { display: none !important; }
```

#### `ide.css` (cores e moldura)

```css
/* cores da IDE */
html:not(.yl-off) {
  --yl-barra: #e4e8ed; --yl-lado: #f0f2f5; --yl-editor: #fff; --yl-linha: #d5dae1; --yl-tinta: #24292f;
  --yl-suave: #5d6673; --yl-num: #98a1ad; --yl-sel: #dbe4ee; --yl-marca: #1f6fb2; --yl-status: #1f6fb2;
  --yl-chave: #8a3ab9; --yl-nome: #1b5fa8; --yl-texto: #2f7a35; --yl-coment: #4b6e48; --yl-campo: #fff;
  --yl-ui: "Segoe UI", sans-serif; --yl-mono: "Cascadia Code", "Cascadia Mono", Consolas, monospace;
  --yl-esq: 338px; --yl-cima: 99px; --yl-baixo: 24px;
  color-scheme: light; background: var(--yl-editor) !important; }
html:not(.yl-off)[dark] {
  --yl-barra: #1a1d23; --yl-lado: #1e2229; --yl-editor: #242931; --yl-linha: #333a45; --yl-tinta: #d5dae3;
  --yl-suave: #8b95a5; --yl-num: #5c6675; --yl-sel: #303845; --yl-marca: #5aa9e6; --yl-status: #2b5f8a;
  --yl-chave: #c792ea; --yl-nome: #82b8f0; --yl-texto: #a9d18e; --yl-coment: #8fae8b; --yl-campo: #1a1d23;
  color-scheme: dark; }

/* o YouTube passa a usar as cores da IDE */
html:not(.yl-off), html:not(.yl-off) body, html:not(.yl-off) ytd-app {
  --yt-spec-base-background: var(--yl-editor) !important;
  --yt-spec-raised-background: var(--yl-lado) !important;
  --yt-spec-menu-background: var(--yl-lado) !important;
  --yt-spec-general-background-a: var(--yl-editor) !important;
  --yt-spec-text-primary: var(--yl-tinta) !important;
  --yt-spec-text-secondary: var(--yl-suave) !important; }
html:not(.yl-off) body, html:not(.yl-off) ytd-app { background: var(--yl-editor) !important; }

/* some a moldura do YouTube; o conteúdo entra na área do editor */
html:not(.yl-off) #masthead-container,
html:not(.yl-off) #frosted-glass,
html:not(.yl-off) ytd-app #guide,
html:not(.yl-off) ytd-mini-guide-renderer { display: none !important; }
html:not(.yl-off) #page-manager.ytd-app {
  margin: var(--yl-cima) 0 var(--yl-baixo) var(--yl-esq) !important; }
html:not(.yl-off) #chips-wrapper { position: static !important; width: auto !important; }

/* faixa vazia do banner dos canais, anúncios e caixas coloridas da busca */
html:not(.yl-off) #page-header-banner,
html:not(.yl-off) ytd-ad-slot-renderer,
html:not(.yl-off) ytd-search ytd-expandable-metadata-renderer { display: none !important; }

/* botões e filtros com as cores da IDE */
html:not(.yl-off) .ytChipShapeChip { background: var(--yl-sel) !important; color: var(--yl-tinta) !important; border-radius: 4px !important; }
html:not(.yl-off) .ytChipShapeActive { background: var(--yl-status) !important; color: #fff !important; }
html:not(.yl-off) ytd-app .ytSpecButtonShapeNextFilled { background: var(--yl-status) !important; color: #fff !important; }

/* moldura */
html.yl-off #yl-ide { display: none; }
#yl-ide { font: 13px/1.45 var(--yl-ui); color: var(--yl-tinta); }
#yl-ide * { box-sizing: border-box; margin: 0; }
#yl-ide > * { position: fixed; z-index: 2000; }
#yl-ide a { color: inherit; text-decoration: none; }
#yl-ide :focus-visible { outline: 1px solid var(--yl-marca); outline-offset: -1px; }

#yl-topo { top: 0; left: 0; right: 0; height: 38px; background: var(--yl-barra); border-bottom: 1px solid var(--yl-linha);
  display: grid; grid-template-columns: 1fr minmax(200px, 480px) 1fr; align-items: center; padding: 0 14px; }
#yl-menu { display: flex; gap: 16px; color: var(--yl-suave); }
#yl-busca { width: 100%; font: inherit; color: inherit; text-align: center; padding: 4px 10px;
  border: 1px solid var(--yl-linha); border-radius: 6px; background: var(--yl-campo); }
#yl-busca::placeholder { color: var(--yl-suave); }

#yl-icones { top: 38px; bottom: 24px; left: 0; width: 48px; background: var(--yl-barra); border-right: 1px solid var(--yl-linha); }
#yl-icones a { height: 48px; display: grid; place-items: center; color: var(--yl-suave); border-left: 2px solid transparent; }
#yl-icones a:hover, #yl-icones a.ativo { color: var(--yl-tinta); }
#yl-icones a.ativo { border-color: var(--yl-marca); }
#yl-icones svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 1.5; }

#yl-lado { top: 38px; bottom: 24px; left: 48px; width: 290px; overflow: auto; padding: 10px 0;
  background: var(--yl-lado); border-right: 1px solid var(--yl-linha); }
#yl-lado h2 { font-size: 13px; font-weight: 600; padding: 0 14px 8px; }
#yl-lado a { display: block; padding: 3px 14px; }
#yl-lado a::before { content: "›"; display: inline-block; width: 14px; color: var(--yl-suave); }
#yl-lado a:hover, #yl-lado a.ativo { background: var(--yl-sel); }

#yl-abas { top: 38px; left: 338px; right: 0; height: 35px; display: flex;
  background: var(--yl-lado); border-bottom: 1px solid var(--yl-linha); }
#yl-abas > * { max-width: 340px; padding: 0 14px; line-height: 34px; color: var(--yl-suave);
  border-right: 1px solid var(--yl-linha); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#yl-abas > .ativa { background: var(--yl-editor); color: var(--yl-tinta); box-shadow: inset 0 2px var(--yl-marca); margin-bottom: -1px; }
#yl-abas > [hidden] { display: none; }
#yl-caminho { top: 73px; left: 338px; right: 0; height: 26px; padding: 4px 20px; color: var(--yl-suave);
  background: var(--yl-editor); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

#yl-status { left: 0; right: 0; bottom: 0; height: 24px; display: flex; align-items: center; gap: 20px; padding: 0 14px;
  font-size: 12px; background: var(--yl-status); color: #fff; }
#yl-tema { margin-left: auto; border: 0; padding: 0 6px; height: 100%; background: none; font: inherit; color: inherit; cursor: pointer; }
#yl-tema:hover { background: rgba(255, 255, 255, .15); }

/* janela estreita: some o explorador, ficam os ícones */
@media (max-width: 1100px) {
  html:not(.yl-off) { --yl-esq: 48px; }
  #yl-lado { display: none; }
  #yl-abas, #yl-caminho { left: 48px; }
}

/* vídeo em tela cheia: sem moldura */
html:has(:fullscreen) #yl-ide, html:fullscreen #yl-ide { display: none; }
html:not(.yl-off):has(:fullscreen) #page-manager.ytd-app,
html:not(.yl-off):fullscreen #page-manager.ytd-app { margin: 0 !important; }
```

#### `listas.css` (linhas de código e grades desfeitas)

```css
/* cada vídeo é uma linha de código numerada */
html:not(.yl-off) ytd-browse, html:not(.yl-off) ytd-search { counter-reset: yl; }
html.yl-off .yl-linha { display: none; }
.yl-linha { display: block !important; position: relative; padding: 0 32px 0 64px; min-height: 1.72em;
  font: 14.5px/1.72 var(--yl-mono) !important; color: var(--yl-tinta) !important; text-decoration: none !important; white-space: pre-wrap; }
.yl-linha span { font: inherit !important; }
.yl-linha::before { counter-increment: yl; content: counter(yl); position: absolute; left: 0; width: 42px; text-align: right; color: var(--yl-num); }
a.yl-linha { padding-left: 82px; }
a.yl-linha:hover { background: var(--yl-sel); }
a.yl-linha:focus-visible { outline: 1px solid var(--yl-marca); outline-offset: -1px; }
a.yl-linha:visited .yl-s { opacity: .65; }
.yl-s { color: var(--yl-texto); } .yl-k { color: var(--yl-chave); } .yl-n { color: var(--yl-nome); } .yl-c { color: var(--yl-coment); }
a.yl-linha .yl-c { color: var(--yl-suave); }

/* o item original some quando a linha existe */
html:not(.yl-off) :is(ytd-rich-item-renderer, ytd-video-renderer, ytd-grid-video-renderer, ytd-playlist-video-renderer, ytd-playlist-renderer,
  ytd-channel-renderer, yt-lockup-view-model, ytm-shorts-lockup-view-model-v2, ytm-shorts-lockup-view-model):has(> .yl-linha) {
  display: block !important; width: 100% !important; max-width: none !important; margin: 0 !important; padding: 0 !important; border: 0 !important; }
html:not(.yl-off) :is(ytd-rich-item-renderer, ytd-video-renderer, ytd-grid-video-renderer, ytd-playlist-video-renderer, ytd-playlist-renderer,
  ytd-channel-renderer, yt-lockup-view-model, ytm-shorts-lockup-view-model-v2, ytm-shorts-lockup-view-model) > .yl-linha ~ *,
html:not(.yl-off) :is(ytd-rich-item-renderer, ytd-video-renderer, ytd-grid-video-renderer, ytd-playlist-video-renderer, ytd-playlist-renderer,
  ytd-channel-renderer, yt-lockup-view-model, ytm-shorts-lockup-view-model-v2, ytm-shorts-lockup-view-model):has(> .yl-linha) > :not(.yl-linha) {
  display: none !important; }

/* explorador: os vídeos da lista como arquivos */
#yl-ide [hidden] { display: none !important; }
#yl-arquivos a { padding: 3px 14px 3px 34px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#yl-arquivos a::before { content: ""; width: 8px; height: 10px; margin-right: 8px; border: 1px solid var(--yl-nome); border-radius: 1px; }
#yl-lado > a:has(+ #yl-arquivos)::before { transform: rotate(90deg); }

/* desfaz grades, carrosséis e margens: tudo em uma coluna, encostado à esquerda */
html:not(.yl-off) :is(ytd-browse, ytd-search) :is(#primary, #container.ytd-search, #contents, ytd-rich-grid-renderer, ytd-two-column-browse-results-renderer,
  ytd-two-column-search-results-renderer, ytd-section-list-renderer, ytd-item-section-renderer, ytd-rich-section-renderer, ytd-rich-shelf-renderer,
  ytd-shelf-renderer, grid-shelf-view-model, .ytGridShelfViewModelGridShelfRow, .ytGridShelfViewModelGridShelfItem) {
  max-width: none !important; margin: 0 !important; padding: 0 !important; border: 0 !important; }
html:not(.yl-off) :is(ytd-browse, ytd-search) :is(#contents, .ytGridShelfViewModelGridShelfRow, .ytGridShelfViewModelGridShelfItem, #dismissible.ytd-rich-shelf-renderer) {
  display: block !important; width: 100% !important; }
html:not(.yl-off) :is(ytd-browse, ytd-search) :is(#primary, ytd-two-column-search-results-renderer, ytd-rich-grid-renderer) { width: 100% !important; min-width: 0 !important; }
html:not(.yl-off) ytd-browse[page-subtype="history"] #primary { width: auto !important; }
html:not(.yl-off) yt-horizontal-list-renderer :is(#scroll-container, #items) { display: block !important; width: 100% !important; transform: none !important; margin: 0 !important; padding: 0 !important; }
html:not(.yl-off) yt-horizontal-list-renderer :is(#left-arrow, #right-arrow),
html:not(.yl-off) ytd-channel-video-player-renderer,
html:not(.yl-off) ytd-recognition-shelf-renderer,
html:not(.yl-off) :is(ytd-browse, ytd-search) .shelf-title-icon { display: none !important; }

/* títulos de seção viram comentários */
html:not(.yl-off) :is(ytd-browse, ytd-search) :is(ytd-shelf-renderer, ytd-reel-shelf-renderer, ytd-rich-shelf-renderer, ytd-item-section-header-renderer, grid-shelf-view-model, yt-section-header-view-model) :is(h2, #title.ytd-item-section-header-renderer) {
  margin: 0 !important; padding: 10px 0 0 64px !important; font: 14.5px/1.72 var(--yl-mono) !important; color: var(--yl-coment) !important; }
html:not(.yl-off) :is(ytd-browse, ytd-search) :is(ytd-shelf-renderer, ytd-reel-shelf-renderer, ytd-rich-shelf-renderer, ytd-item-section-header-renderer, grid-shelf-view-model, yt-section-header-view-model) :is(h2, #title.ytd-item-section-header-renderer) * {
  font: inherit !important; color: inherit !important; }
html:not(.yl-off) :is(ytd-browse, ytd-search) :is(ytd-shelf-renderer, ytd-reel-shelf-renderer, ytd-rich-shelf-renderer, ytd-item-section-header-renderer, grid-shelf-view-model, yt-section-header-view-model) :is(h2, #title.ytd-item-section-header-renderer)::before { content: "// "; }
html:not(.yl-off) :is(ytd-browse, ytd-search) ytd-shelf-renderer #subtitle { display: none !important; }

/* cabeçalho do canal: menor e rolando junto com a página */
html:not(.yl-off) ytd-browse tp-yt-app-header { position: static !important; transform: none !important; margin: 0 !important; }
html:not(.yl-off) ytd-browse tp-yt-app-header-layout > #wrapper > #contentContainer { padding-top: 0 !important; }
html:not(.yl-off) ytd-browse #page-header { padding-top: 0 !important; }
html:not(.yl-off) ytd-browse #page-header h1 { font-size: 20px !important; line-height: 1.4 !important; }

/* enquanto a linha não é montada o item não aparece; se algo falhar, ele surge sozinho */
@keyframes yl-surgir { from { opacity: 0; } to { opacity: 1; } }
html:not(.yl-off) :is(ytd-browse, ytd-search) :is(ytd-rich-item-renderer, ytd-video-renderer, ytd-grid-video-renderer, ytd-playlist-video-renderer,
  ytd-playlist-renderer, ytd-channel-renderer, yt-lockup-view-model, ytm-shorts-lockup-view-model-v2):not(:has(.yl-linha)):not(.yl-linha ~ *) { animation: yl-surgir .1s 1.5s backwards; }
.yl-cabeca { width: 100%; }
html:not(.yl-off) ytd-browse #page-header :is(yt-content-metadata-view-model, yt-description-preview-view-model) span:not(a *) { color: var(--yl-suave) !important; }
html:not(.yl-off) ytd-browse #page-header .ytIconWrapperHost { color: var(--yl-suave) !important; }
```

#### `arquivo.css` (arquivo aberto e painel da direita)

```css
/* o arquivo aberto ocupa a área do editor */
#yl-caixa { counter-reset: yl; padding: 4px 0 80px; }
html.yl-off #yl-caixa { display: none; }
.yl-t { color: var(--yl-nome); font-weight: 700 !important; }
#yl-caixa a { color: inherit; text-decoration: underline; text-underline-offset: 3px; text-decoration-color: var(--yl-num); }
#yl-caixa a:hover { color: var(--yl-marca); }

html:not(.yl-off) ytd-watch-flexy #columns { display: block !important; min-width: 0 !important; max-width: none !important; margin: 0 !important; }
html:not(.yl-off) ytd-watch-flexy #primary { min-width: 0 !important; max-width: none !important; margin: 0 !important; padding: 0 !important; }
html.yl-ver:not(.yl-off) ytd-watch-flexy #player { padding: 8px 20px; box-sizing: border-box; }

/* título, canal e descrição do YouTube continuam na página, só que invisíveis: são a fonte do arquivo.
   Não usar display: none, senão o YouTube recolhe os botões e o Perguntar some */
html:not(.yl-off):not(.yl-original) ytd-watch-flexy ytd-watch-metadata {
  position: absolute !important; width: 100%; height: 0 !important; margin: 0 !important; overflow: hidden !important; visibility: hidden !important; pointer-events: none; }
html.yl-original:not(.yl-off) ytd-watch-flexy ytd-watch-metadata { margin: 0 !important; padding: 8px 20px; }

/* recomendações: vão para o explorador */
html:not(.yl-off) ytd-watch-flexy #related {
  position: absolute !important; height: 0 !important; overflow: hidden !important; visibility: hidden !important; }

/* coluna direita: painel fixo, como o chat de uma IDE */
html:not(.yl-off) { --yl-dir: 0px; }
html.yl-painel:not(.yl-off) { --yl-dir: 360px; }
html:not(.yl-off) #page-manager.ytd-app { margin-right: var(--yl-dir) !important; }
#yl-abas, #yl-caminho { right: var(--yl-dir); }
html:not(.yl-off) ytd-watch-flexy #secondary {
  position: fixed !important; top: 38px; right: 0; bottom: 24px; width: 360px !important; min-width: 0 !important; margin: 0 !important; padding: 0 !important;
  z-index: 1999; box-sizing: border-box; overflow: auto; background: var(--yl-lado); border-left: 1px solid var(--yl-linha); }
html:not(.yl-off):not(.yl-painel) ytd-watch-flexy #secondary { visibility: hidden !important; pointer-events: none; }
html:not(.yl-off) ytd-watch-flexy #secondary-inner { padding: 0 !important; margin: 0 !important; }
html:not(.yl-off) ytd-watch-flexy #secondary ytd-engagement-panel-section-list-renderer {
  margin: 0 !important; border: 0 !important; border-radius: 0 !important; background: var(--yl-lado) !important; }
html:not(.yl-off) ytd-watch-flexy #secondary ytd-engagement-panel-section-list-renderer[visibility="ENGAGEMENT_PANEL_VISIBILITY_EXPANDED"] {
  height: calc(100vh - 62px) !important; max-height: none !important; }

/* botões da barra de abas */
#yl-abas > #yl-acoes { display: flex; max-width: none; margin-left: auto; padding: 0; border: 0; flex: none; }
#yl-acoes button { height: 34px; padding: 0 14px; border: 0; background: none; font: inherit; color: var(--yl-suave); cursor: pointer; }
#yl-acoes button:hover { background: var(--yl-sel); color: var(--yl-tinta); }
#yl-acoes #yl-ver { color: var(--yl-texto); }
#yl-lingua { border: 0; padding: 0 6px; height: 100%; background: none; font: inherit; color: inherit; cursor: pointer; }
#yl-lingua:disabled { cursor: default; }
#yl-lingua:not(:disabled):hover { background: rgba(255, 255, 255, .15); }

/* pasta "recomendados" no explorador */
#yl-recomendados button { display: block; width: 100%; padding: 3px 14px; border: 0; background: none; font: inherit; color: inherit; text-align: left; cursor: pointer; }
#yl-recomendados button::before { content: "›"; display: inline-block; width: 14px; color: var(--yl-suave); }
#yl-recomendados button.aberta::before { transform: rotate(90deg); }
#yl-recomendados button:hover { background: var(--yl-sel); }
#yl-recomendados a { padding: 3px 14px 3px 34px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#yl-recomendados a::before { content: ""; width: 8px; height: 10px; margin-right: 8px; border: 1px solid var(--yl-nome); border-radius: 1px; }

html:has(:fullscreen):not(.yl-off) ytd-watch-flexy #secondary { display: none !important; }

/* sem brilho em volta do player, sem rolagem lateral */
html:not(.yl-off) ytd-watch-flexy { background: var(--yl-editor) !important; overflow-x: clip; }
html:not(.yl-off) ytd-watch-flexy #cinematics-container, html:not(.yl-off) ytd-watch-flexy #cinematics { display: none !important; }
html:not(.yl-off) ytd-watch-flexy #secondary ytd-engagement-panel-section-list-renderer :is(#header, #content, #footer, ytd-engagement-panel-title-header-renderer) { background: transparent !important; }
```

### Estado atual

- **Pronto e em uso:** versão 0.17, testada e aprovada em 22/12/2026. Todos os passos do plano foram concluídos.
- **Backups:** `backup\extensao-0.14\`, `backup\extensao-0.16\` e `backup\extensao-0.17\`. Para voltar a uma delas, remover a extensão em `edge://extensions` e carregar a pasta do backup.
- **Limites conhecidos:** depende dos nomes internos do YouTube e pode quebrar se a tela mudar; o menu "..." de cada vídeo não aparece nas listas; trocar de vídeo pelos arquivos da última lista pode recarregar a página; o endereço e os registros de rede continuam mostrando youtube.com.
- **Ideias, sem decisão:** trazer o menu "..." de volta; aba do navegador com o nome do arquivo aberto; tirar marcações como `[música]` do texto.

---

## Capítulo 2 — Painel do Perguntar no visual da IDE e nome ReadTube no Edge (22/12/2026)

### 2.1 — O que mudou

| Versão | O que entrou |
|---|---|
| 0.18 | Painel do Perguntar no visual da IDE (arquivo novo `perguntar.css`); correção do texto escuro sobre fundo escuro (`ide.js`) |
| 0.19 | Nome da extensão no Edge e dica do ícone: de "YouTube Leitura" e "Modo leitura" para "ReadTube" (`manifest.json`) |

O painel ficou como na prévia `previa-codigo.html`: cabeçalho de 35 px na altura das abas, resposta em texto corrido sem balão nem ícone, a pergunta em caixa discreta à direita, sugestões em lista com `›` e campo igual ao da busca, sempre embaixo. É só aparência: quem pergunta, responde e fecha continua sendo o YouTube.

### 2.2 — Problema encontrado e solução

| Problema | Causa | Solução |
|---|---|---|
| Em algumas visitas, o texto dos painéis saía escuro sobre fundo escuro | O YouTube serve mais de uma versão do CSS. Uma delas traz uma paleta clara em `:root:root`, que vence o `[dark]` do `<html>` ligado pela extensão. Já podia acontecer na 0.17 | Marcar `dark` também no `<body>`: as cores escuras passam a valer dali para baixo |

**Cuidado ao mexer:** o Perguntar só aparece com login. Os nomes usados no `perguntar.css` saíram do CSS público do YouTube em 22/12/2026, que tem duas formas de chat (`ytwYouChat...` com `chatInputViewModel...`, e `ytChatItem...` com `ytChatInputComposer...`). As duas estão cobertas. Se o YouTube trocar algum nome, aquela parte volta ao visual original e continua funcionando.

### 2.3 — Como foi testado

- **0.18, automático:** chat simulado com o CSS real do YouTube, nas duas formas e nos dois temas. No YouTube real, sem login: painel verdadeiro de transcrição (abrir, fechar, trocar tema), a paleta clara reproduzida na 0.17 e corrigida na 0.18, busca e vídeo aberto.
- **0.18, pelo João:** testada no Edge e aprovada em 22/12/2026.
- **0.19:** só troca de nome; conferido que o `manifest.json` é válido e que os outros arquivos são iguais aos da 0.18.

### 2.4 — Código

Os arquivos que não aparecem aqui continuam iguais aos do Capítulo 1.

#### `manifest.json` (completo, 0.19)

JSON não aceita comentário. Antes: `"name": "YouTube Leitura"`, `"version": "0.17"`, `"default_title": "Modo leitura"` e a lista de `css` sem o `perguntar.css`.

```json
{
  "manifest_version": 3,
  "name": "ReadTube",
  "version": "0.19",
  "permissions": ["storage"],
  "action": { "default_title": "ReadTube" },
  "background": { "service_worker": "fundo.js" },
  "content_scripts": [{
    "matches": ["https://www.youtube.com/*"],
    "js": ["pagina.js", "ide.js", "listas.js", "arquivo.js"],
    "css": ["leitura.css", "ide.css", "listas.css", "arquivo.css", "perguntar.css"],
    "run_at": "document_start"
  }]
}
```

#### `ide.js` (dois trechos)

No arquivo está só o código novo; o antigo aparece comentado aqui para registro.

```js
// function aplicarTema() {
//   if (ligado) raiz.toggleAttribute('dark', tema === 'escuro');
// }
// Joao 22/12/2026
//
// Marca o tema escuro também no <body>, para vencer a paleta clara que o YouTube manda em algumas visitas
//
function aplicarTema() {
  if (!ligado) return;
  raiz.toggleAttribute('dark', tema === 'escuro');
  // para parte dos usuários o YouTube manda uma paleta clara que vence o tema escuro do <html>; no <body> o escuro volta a valer
  document.body?.toggleAttribute('dark', tema === 'escuro');
}
//
```

No começo de `atualizarIde()`:

```js
  if (!ligado || !document.getElementById('yl-ide')) return;
  // Joao 22/12/2026
  //
  // Reaplica o tema a cada atualização da moldura
  //
  aplicarTema();   // o <body> pode ainda não existir na primeira chamada
  //
```

#### `perguntar.css` (arquivo novo, completo)

```css
/* Perguntar (e os outros painéis da coluna direita) com a cara da IDE.
   Só aparência: quem pergunta, responde e fecha continua sendo o YouTube.
   Nomes tirados do CSS do YouTube em 22/12/2026; se ele trocar algum, o painel volta ao visual original e segue funcionando */

/* cabeçalho na mesma altura das abas */
html:not(.yl-off) ytd-watch-flexy #secondary ytd-engagement-panel-title-header-renderer #header {
  height: 35px; min-height: 0 !important; padding: 0 6px 0 16px !important; box-sizing: border-box; border-bottom: 1px solid var(--yl-linha) !important; }
html:not(.yl-off) ytd-watch-flexy #secondary ytd-engagement-panel-title-header-renderer #title-container { margin: 0 8px 0 0 !important; padding: 0 !important; }
html:not(.yl-off) ytd-watch-flexy #secondary ytd-engagement-panel-title-header-renderer #title-text {
  font-size: 13px !important; font-weight: 600 !important; line-height: 34px !important; font-variation-settings: normal !important; color: var(--yl-tinta) !important; }
html:not(.yl-off) ytd-watch-flexy #secondary ytd-engagement-panel-title-header-renderer :is(#subtitle, #contextual-info) { font-size: 12px !important; color: var(--yl-suave) !important; }
html:not(.yl-off) ytd-watch-flexy #secondary ytd-engagement-panel-title-header-renderer #icon { display: none !important; }
html:not(.yl-off) ytd-watch-flexy #secondary :is(.ytPanelHeaderViewModelHost, .ytPanelHeaderViewModelTitleContainer) { background: transparent !important; color: var(--yl-tinta) !important; }

/* o conteúdo ocupa o resto da altura, com o campo sempre embaixo */
html:not(.yl-off) ytd-watch-flexy #secondary ytd-engagement-panel-section-list-renderer[target-id="PAyouchat"] #content { height: auto !important; min-height: 0 !important; }

/* resposta: texto corrido, sem balão nem ícone */
html:not(.yl-off) #secondary :is(.ytwYouChatItemViewModelHost, .ytChatItemViewModelItemContent) {
  background: none !important; color: var(--yl-tinta) !important; border-radius: 0 !important; padding: 0 16px !important; margin: 6px 0 !important;
  font-size: 13.5px !important; line-height: 1.55 !important; }
html:not(.yl-off) #secondary :is(.ytwYouChatItemViewModelHost, .ytChatItemViewModelItemContent) :is(.ytwMarkdownDivHost, p, li, strong, yt-attributed-string, .ytAttributedStringHost) {
  font-size: 13.5px !important; line-height: 1.55 !important; }
html:not(.yl-off) #secondary :is(.ytwYouChatItemViewModelIcon, .ytwYouChatItemViewModelIconVertical, .ytChatItemViewModelIcon) { display: none !important; }
html:not(.yl-off) #secondary .ytwYouChatItemViewModelWelcomeMessage { padding: 0 !important; font-size: 13.5px !important; line-height: 1.55 !important; font-variation-settings: normal !important; }

/* texto formatado: títulos, código, tabelas, links e tempos do vídeo */
html:not(.yl-off) #secondary .ytwMarkdownDivHost :is(h1, h2, h3, h4, h1 strong, h2 strong, h3 strong, h4 strong) {
  font-size: 13.5px !important; line-height: 1.55 !important; font-weight: 700 !important; font-variation-settings: normal !important; color: var(--yl-nome) !important; }
html:not(.yl-off) #secondary .ytwMarkdownDivHost strong { font-weight: 600 !important; }
html:not(.yl-off) #secondary .ytwMarkdownDivHost pre { padding: 8px 10px !important; background: var(--yl-editor) !important; border-radius: 4px !important; }
html:not(.yl-off) ytd-app #secondary .ytwMarkdownDivHost :is(pre, code, pre *):not(.yl-linha, .yl-linha *) { font-family: var(--yl-mono) !important; font-size: 12.5px !important; }
html:not(.yl-off) #secondary .ytwMarkdownDivHost :is(table, th, td, tr) { background: none !important; border-color: var(--yl-linha) !important; border-radius: 0 !important; }
html:not(.yl-off) #secondary :is(.ytwYouChatItemViewModelHost, .ytChatItemViewModelItemContent) :is(a, .ytwMarkdownDivTimestamp) {
  color: var(--yl-marca) !important; border: 0 !important; background: none !important; text-decoration: none !important; }
html:not(.yl-off) #secondary :is(.ytwYouChatItemViewModelHost, .ytChatItemViewModelItemContent) :is(a, .ytwMarkdownDivTimestamp):hover { text-decoration: underline !important; }

/* a sua pergunta */
html:not(.yl-off) #secondary .ytChatUserTurnViewModelTextContainer {
  margin: 10px 16px 10px 42px !important; padding: 7px 12px !important; max-width: none !important; min-width: 0 !important;
  border: 0 !important; border-radius: 6px !important; background: var(--yl-sel) !important; color: var(--yl-tinta) !important; font-size: 13.5px !important; line-height: 1.5 !important; }

/* sugestões: lista à esquerda, como os arquivos do explorador */
html:not(.yl-off) #secondary .ytwYouChatChipsDataHost { align-items: stretch !important; padding: 6px 0; }
html:not(.yl-off) #secondary .ytwYouChatChipsDataChipWrapper { justify-content: flex-start !important; max-width: none !important; }
html:not(.yl-off) #secondary .ytSuggestedPromptViewModelHost { width: 100% !important; max-width: none !important; }
html:not(.yl-off) #secondary :is(.ytwYouChatChipsDataChip, .ytSuggestedPromptViewModelPrompt, .ytSuggestionChipHost) {
  display: flex !important; align-items: baseline !important; width: 100% !important; height: auto !important; min-height: 0 !important; box-sizing: border-box;
  margin: 0 !important; padding: 4px 16px !important; border: 0 !important; border-radius: 0 !important; background: none !important;
  color: var(--yl-tinta) !important; font-size: 13px !important; line-height: 1.5 !important; text-align: left !important; }
html:not(.yl-off) #secondary :is(.ytwYouChatChipsDataChip, .ytSuggestedPromptViewModelPrompt, .ytSuggestionChipHost)::before { content: "›"; flex: none; width: 14px; color: var(--yl-suave); }
html:not(.yl-off) #secondary :is(.ytwYouChatChipsDataChip, .ytSuggestedPromptViewModelPrompt, .ytSuggestionChipHost):hover { background: var(--yl-sel) !important; }
html:not(.yl-off) #secondary .ytwYouChatChipsDataChip[data-disabled="true"] { color: var(--yl-suave) !important; }
html:not(.yl-off) #secondary :is(.ytSuggestedPromptViewModelPromptText, .ytSuggestionChipHostSuggestionText) {
  margin: 0 !important; color: inherit !important; font-size: 13px !important; font-weight: 400 !important; line-height: 1.5 !important; white-space: normal !important; max-height: none !important; -webkit-line-clamp: none !important; }
html:not(.yl-off) #secondary :is(.ytSuggestedPromptViewModelLeadingAccessory, .ytSuggestedPromptViewModelHoverOverlay) { display: none !important; }

/* campo de pergunta: igual ao da busca, só que alinhado à esquerda */
html:not(.yl-off) #secondary .ytChatInputComposerViewModelHost { max-width: none !important; padding: 10px 16px 12px !important; }
html:not(.yl-off) #secondary .chatInputViewModelChatInputWrapper { padding: 10px 16px 6px !important; box-shadow: none !important; }
html:not(.yl-off) #secondary :is(.ytChatInputComposerViewModelInputBoxContainer, .chatInputViewModelChatInputForm) {
  border: 1px solid var(--yl-linha) !important; border-radius: 6px !important; background: var(--yl-campo) !important; box-shadow: none !important; }
html:not(.yl-off) #secondary :is(.ytChatInputComposerViewModelInputBoxContainer, .chatInputViewModelChatInputForm):focus-within { border-color: var(--yl-marca) !important; }
html:not(.yl-off) #secondary .ytChatInputComposerViewModelInputBoxContainer { padding: 8px 6px 4px 12px !important; }
html:not(.yl-off) #secondary .ytChatInputComposerViewModelControlsRow { min-height: 30px !important; margin-top: 2px !important; }
html:not(.yl-off) #secondary :is(.ytChatInputComposerViewModelAnimationOverlayContainer, .ytChatInputComposerViewModelAnimationLayer) { display: none !important; }
html:not(.yl-off) #secondary .chatInputViewModelChatInput { background: none !important; border-radius: 0 !important; padding: 8px 12px !important; }
html:not(.yl-off) #secondary :is(.chatInputViewModelChatInput, .ytChatInputComposerViewModelInputFieldContainer, .ytChatInputComposerViewModelInputFieldContainer *) {
  color: var(--yl-tinta) !important; font-size: 13.5px !important; line-height: 1.5 !important; }
html:not(.yl-off) #secondary :is(.chatInputViewModelChatInput, .ytChatInputComposerViewModelInputFieldContainer textarea)::placeholder { color: var(--yl-suave) !important; }
html:not(.yl-off) #secondary :is(.chatInputViewModelChatDisclaimer, .ytDisclaimerItemViewModelHost, .ytChatInputComposerViewModelFooterContainer) {
  padding: 4px 16px 8px !important; color: var(--yl-suave) !important; font-size: 11px !important; line-height: 1.4 !important; text-align: left !important; }

/* botões do painel: pequenos e retos (enviar, fechar, gostei, copiar) */
html:not(.yl-off) ytd-watch-flexy #secondary ytd-engagement-panel-section-list-renderer .ytSpecButtonShapeNextHost {
  height: 28px !important; line-height: 28px !important; font-size: 12px !important; border-radius: 4px !important; background: none !important; color: var(--yl-suave) !important; }
html:not(.yl-off) ytd-watch-flexy #secondary ytd-engagement-panel-section-list-renderer .ytSpecButtonShapeNextHost:is(.ytSpecButtonShapeNextIconButton, .ytSpecButtonShapeNextOnlyIcon) {
  width: 28px !important; padding: 0 !important; display: inline-flex !important; align-items: center; justify-content: center; }
html:not(.yl-off) ytd-watch-flexy #secondary ytd-engagement-panel-section-list-renderer .ytSpecButtonShapeNextHost:not(:disabled):hover { background: var(--yl-sel) !important; color: var(--yl-tinta) !important; }
html:not(.yl-off) ytd-watch-flexy #secondary ytd-engagement-panel-section-list-renderer .ytSpecButtonShapeNextHost :is(.ytSpecTouchFeedbackShapeHost, .ytSpecTouchFeedbackShapeFill, .ytSpecTouchFeedbackShapeStroke) { border-radius: 4px !important; }
html:not(.yl-off) ytd-watch-flexy #secondary ytd-engagement-panel-section-list-renderer .ytSpecButtonShapeNextHost :is(.ytSpecButtonShapeNextIcon, .ytSpecButtonShapeNextIcon *) { width: 18px !important; height: 18px !important; margin: 0 !important; }
html:not(.yl-off) ytd-watch-flexy #secondary ytd-engagement-panel-section-list-renderer :is(.ytChatInputComposerViewModelSubmitButtonWrapper, .chatInputViewModelChatInputForm) .ytSpecButtonShapeNextHost:not(:disabled) { color: var(--yl-marca) !important; }

html:not(.yl-off) #secondary .ytResponseActionsViewModelHost { padding: 0 11px !important; font-size: 12px !important; color: var(--yl-suave) !important; }

/* campo de busca dos outros painéis */
html:not(.yl-off) ytd-watch-flexy #secondary .ytSearchInputViewModelHost { background: var(--yl-campo) !important; border: 1px solid var(--yl-linha); border-radius: 6px !important; }
html:not(.yl-off) #secondary .ytChatInputComposerViewModelInputFieldContainer { overflow-x: hidden !important; }

/* "pensando": só o texto */
html:not(.yl-off) #secondary :is(.ytChatLoadingViewModelLoadingSvg, .ytChatLoadingViewModelDynamicTextAsset) { height: 18px !important; }
html:not(.yl-off) #secondary .ytChatLoadingViewModelHost { padding: 0 16px; }
html:not(.yl-off) #secondary .ytChatLoadingViewModelDynamicTextString { font-size: 13px !important; line-height: 1.5 !important; color: var(--yl-suave) !important; }

/* barra de rolagem fina */
html:not(.yl-off) ytd-watch-flexy #secondary, html:not(.yl-off) ytd-watch-flexy #secondary * { scrollbar-width: thin; scrollbar-color: var(--yl-num) transparent; }
```

### Estado atual

- **Pronto e em uso:** a 0.18 foi testada e aprovada em 22/12/2026. A 0.19 é a 0.18 com o nome ReadTube; falta só recarregar a extensão em `edge://extensions` e conferir o nome.
- **Backups:** `backup\extensao-0.14\`, `backup\extensao-0.16\`, `backup\extensao-0.17\` e `backup\extensao-0.19\`. Para voltar a uma delas, remover a extensão em `edge://extensions` e carregar a pasta do backup.
- **Limites conhecidos e ideias:** os mesmos do Capítulo 1.

---

## Capítulo 3 — Atalho de teclado para abrir e fechar o vídeo (23/12/2026)

### 3.1 — O que mudou

| Versão | O que entrou |
|---|---|
| 0.20 | Atalho Alt+V para abrir e fechar o vídeo; se estiver em tela cheia, sai dela ao fechar |
| 0.21 | Atalho trocado para **Ctrl+Espaço**; o Alt+V deixou de valer |

| Decisão | Motivo |
|---|---|
| Ctrl com uma tecla da mão esquerda | Pedido do João, para usar com uma mão só |
| Espaço, e não outra tecla próxima | As vizinhas já têm função no Edge ou ficam coladas em uma perigosa (Ctrl+W fecha a aba) |
| Mesma ação do botão ▶ Ver o vídeo | Uma função só (`alternarVideo`): abre tocando, fecha pausando |

O atalho só vale com um vídeo aberto e a extensão ligada. Funciona com o cursor na busca, no player ou no botão.

**Cuidado ao mexer:** o espaço pausa o vídeo no YouTube e também aciona o botão que estiver em foco. Por isso a extensão bloqueia a tecla ao apertar e ao soltar.

### 3.2 — Como foi testado

- **Automático, no YouTube real, sem login:** abrir e fechar; cursor no botão, no player e na busca; tecla segurada; Ctrl+Alt+Espaço, Ctrl+Shift+Espaço e o Alt+V antigo (não fazem nada); lista de vídeos; extensão desligada.
- **Tela cheia:** o navegador de teste não permite, então não entrou no teste automático.
- **Pelo João:** 0.21 testada no Edge e aprovada em 23/12/2026.

### 3.3 — Código

No `manifest.json` só mudou a versão, de `0.19` para `0.21`. Os arquivos que não aparecem aqui continuam iguais aos dos capítulos anteriores. Nos arquivos está só o código, sem os cabeçalhos.

#### `arquivo.js`

Função `alternarVideo`, com uma linha nova (a da tela cheia):

```js
// Joao 23/12/2026
//
// Ao fechar o vídeo, sai também da tela cheia
//
function alternarVideo() {
  liberado = !liberado;
  raiz.classList.toggle('yl-ver', liberado);
  scrollTo(0, 0);
  window.dispatchEvent(new Event('resize'));   // o player recalcula o tamanho
  const v = document.querySelector('#movie_player video') || document.querySelector('video');
  if (v && liberado) { v.muted = false; delete v.dataset.ylCalado; v.play(); }
  else if (v) v.pause();
  if (!liberado && document.fullscreenElement) document.exitFullscreen();
  atualizarIde();
}
//
```

Logo depois dela, o atalho:

```js
// Joao 23/12/2026
//
// Ctrl+Espaço abre e fecha o vídeo; o YouTube não recebe a tecla, nem ao soltar (o espaço pausa o vídeo)
//
let espacoPreso = false;
window.addEventListener('keydown', e => {
  if (!ligado || e.code !== 'Space' || !e.ctrlKey || e.altKey || e.shiftKey || e.metaKey) return;
  if (location.pathname !== '/watch' || !document.getElementById('yl-ide')) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  espacoPreso = true;
  if (!e.repeat) alternarVideo();
}, true);
window.addEventListener('keyup', e => {
  if (e.code !== 'Space' || !espacoPreso) return;
  espacoPreso = false;
  e.preventDefault();
  e.stopImmediatePropagation();
}, true);
//
```

#### `ide.js`

Em `montarIde()`, depois de `ver.id = 'yl-ver';`:

```js
  // Joao 23/12/2026
  //
  // Mostra o atalho ao passar o mouse no botão
  //
  ver.title = 'Ctrl+Espaço';
  //
```

### Estado atual

- **Pronto e em uso:** versão 0.21, testada e aprovada em 23/12/2026.
- **Backups:** `backup\extensao-0.14\`, `0.16`, `0.17`, `0.19` e `0.21`. Para voltar a uma delas, remover a extensão em `edge://extensions` e carregar a pasta do backup.
- **GitHub:** `README.md` criado e pasta `github\ReadTube\` pronta (extensão, histórico e README). O envio ainda não foi feito: o PC não tem Git nem GitHub CLI e depende do login do João.
- **Limites conhecidos:** os mesmos dos capítulos anteriores.
- **Em discussão, sem decisão:** segundo modo, com o YouTube normal e acesso à transcrição.

---

## Capítulo 4 — Dois modos, Leitura e Vídeo, e tempo clicável (23/12/2026)

### 4.1 — O que mudou na 0.22

| Parte | Como ficou |
|---|---|
| Ícone | O Edge abre com a extensão em OFF. Um clique liga em Leitura. Com ela ligada, o clique abre o menu Leitura / Vídeo / Desligar. No modo Vídeo o ícone mostra `VID` |
| Modo Vídeo (novo) | YouTube normal, com o botão **Transcrição** ao lado de Curtir. Abre um painel acima das recomendações, com parágrafos, busca sem acento, copiar (título, link e texto) e o minuto de cada parágrafo |
| Tempo clicável | Nos dois modos, o minuto do parágrafo leva o vídeo até aquele ponto |
| Leitura | Escondida a faixa "Mais vídeos / Descrição / Comentários", que o YouTube mostra para parte dos usuários |

| Decisão | Motivo |
|---|---|
| Painel aberto por botão (opção A), e não sempre aberto ou embaixo do vídeo | Só aparece quando pedido e permite ler e assistir juntos |
| Ligar entra sempre em Leitura | Pedido do João: é o uso principal; o Vídeo é escolhido no menu |
| Ler a transcrição pelo painel do próprio YouTube | O YouTube já tem o texto, escondido no fim da descrição; o código de leitura é o mesmo nos dois modos |

### 4.2 — Como funciona por dentro

- O navegador guarda `ligado` (sim ou não) e `modo` (`leitura` ou `video`). Na página, `ligado` só vale para Leitura; o Vídeo usa `modoVideo` e a classe `yl-video`. Assim, nada da Leitura roda no modo Vídeo.
- O menu só existe com a extensão ligada (`setPopup`). Desligada, o clique no ícone chega ao `onClicked`, que liga.
- Trocar de modo recarrega as abas do YouTube, como já era ao ligar e desligar.

### 4.3 — Problemas encontrados e solução

| Problema | Causa | Solução |
|---|---|---|
| Ir para um tempo durante um anúncio mexeria no anúncio | O anúncio usa o mesmo player | `irPara` espera o anúncio acabar |
| Dois cliques em tempos diferentes durante o anúncio | Os dois ficavam esperando | Vale só o último clique |
| O painel poderia abrir num lugar invisível | Janela estreita e algumas versões do YouTube escondem a coluna da direita | Nesse caso o painel vai para baixo do título |
| O selo OFF podia demorar a aparecer | Só era posto ao instalar ou abrir o Edge | Também é posto sempre que a extensão acorda |

### 4.4 — Como foi testado

- **Automático, no YouTube real, sem login:** Leitura com tempos; tempo clicável com e sem anúncio (simulado); Vídeo com abrir, fechar, buscar, copiar, ir para um tempo e trocar de vídeo sem recarregar; coluna da direita escondida; extensão desligada.
- **Extensão carregada num Edge separado:** ligar, menu, trocar de modo, desligar e religar (o clique no ícone foi simulado).
- **Parágrafos:** 400 textos gerados, com a mesma quebra da 0.21 e o tempo certo em todos.
- **Pelo João:** testada no Edge, com a conta dele, e aprovada em 23/12/2026.

### 4.5 — Código

Arquivos novos ou refeitos aparecem inteiros. Nos outros, só os trechos que mudaram, com o antigo comentado para registro; no arquivo está só o código novo.

#### `manifest.json` (completo)

```json
{
  "manifest_version": 3,
  "name": "ReadTube",
  "version": "0.22",
  "permissions": ["storage"],
  "action": { "default_title": "ReadTube" },
  "background": { "service_worker": "fundo.js" },
  "content_scripts": [{
    "matches": ["https://www.youtube.com/*"],
    "js": ["pagina.js", "ide.js", "listas.js", "arquivo.js", "video.js"],
    "css": ["leitura.css", "ide.css", "listas.css", "arquivo.css", "perguntar.css", "video.css"],
    "run_at": "document_start"
  }]
}
```

#### `fundo.js` (refeito, completo; o antigo está no Capítulo 1)

```js
// desligada: o clique no ícone liga em Leitura. Ligada: o clique abre o menu (menu.html)
async function mostrarEstado() {
  const { ligado = false, modo = 'leitura' } = await chrome.storage.local.get(['ligado', 'modo']);
  await chrome.action.setPopup({ popup: ligado ? 'menu.html' : '' });
  await chrome.action.setBadgeText({ text: !ligado ? 'OFF' : modo === 'video' ? 'VID' : '' });
}

// padrão desligado: ao instalar, recarregar ou abrir o navegador
async function desligar() {
  await chrome.storage.local.set({ ligado: false });
  await mostrarEstado();
}
chrome.runtime.onInstalled.addListener(desligar);
chrome.runtime.onStartup.addListener(desligar);
chrome.storage.onChanged.addListener(mostrarEstado);
mostrarEstado();   // o selo certo sempre que o Edge acorda a extensão

// só chega aqui sem menu, ou seja, com a extensão desligada
chrome.action.onClicked.addListener(() => chrome.storage.local.set({ ligado: true, modo: 'leitura' }));
```

#### `menu.html` (novo)

```html
<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<title>ReadTube</title>
<style>
:root { color-scheme: light dark; }
body { width: 230px; margin: 0; padding: 6px; font: 13px/1.4 "Segoe UI", sans-serif; }
button { display: block; width: 100%; padding: 8px 10px 8px 28px; border: 0; border-radius: 5px; background: none; font: inherit; color: inherit; text-align: left; cursor: pointer; position: relative; }
button:hover { background: rgba(128, 128, 128, .18); }
button:focus-visible { outline: 2px solid Highlight; outline-offset: -2px; }
button[aria-checked="true"]::before { content: "✓"; position: absolute; left: 10px; }
small { display: block; font-size: 12px; opacity: .7; }
hr { margin: 6px 0; border: 0; border-top: 1px solid rgba(128, 128, 128, .35); }
</style>
</head>
<body>
<div role="menu" aria-label="ReadTube">
  <button role="menuitemradio" data-modo="leitura">Leitura<small>YouTube como texto</small></button>
  <button role="menuitemradio" data-modo="video">Vídeo<small>YouTube normal, com a transcrição</small></button>
  <hr>
  <button role="menuitem" id="desligar">Desligar</button>
</div>
<script src="menu.js"></script>
</body>
</html>
```

#### `menu.js` (novo)

```js
// menu do ícone, com a extensão ligada: trocar de modo ou desligar
const escolher = async novo => { await chrome.storage.local.set(novo); window.close(); };

chrome.storage.local.get({ modo: 'leitura' }).then(({ modo }) => {
  document.querySelectorAll('[data-modo]').forEach(b => {
    b.setAttribute('aria-checked', b.dataset.modo === modo);
    b.onclick = () => escolher({ modo: b.dataset.modo });
  });
});
document.getElementById('desligar').onclick = () => escolher({ ligado: false });
```

#### `video.js` (novo)

```js
// modo Vídeo: YouTube normal, com um botão Transcrição que abre o texto num painel ao lado do vídeo
let painelLido = null;   // { video, paragrafos } do vídeo aberto

const videoAtual = () => new URLSearchParams(location.search).get('v');
// troca letra por letra, para as posições continuarem valendo no texto original
const semAcento = t => t.replace(/[À-ɏ]/g, c => c.normalize('NFD')[0]).toLowerCase();

// ao lado de Curtir e Compartilhar, com a aparência dos botões do YouTube
function porBotaoTranscricao() {
  if (location.pathname !== '/watch' || document.getElementById('yl-transcrever')) return;
  const acoes = document.querySelector('ytd-watch-flexy ytd-watch-metadata #actions-inner ytd-menu-renderer');
  if (!acoes) return;
  const b = novo('button', 'Transcrição');
  b.id = 'yl-transcrever';
  b.className = 'ytSpecButtonShapeNextHost ytSpecButtonShapeNextTonal ytSpecButtonShapeNextMono ytSpecButtonShapeNextSizeM';
  b.setAttribute('aria-expanded', Boolean(document.getElementById('yl-painel-texto')));
  b.onclick = alternarPainel;
  acoes.prepend(b);
}

function fecharPainel() {
  document.getElementById('yl-painel-texto')?.remove();
  document.getElementById('yl-transcrever')?.setAttribute('aria-expanded', false);
}

function montarPainel() {
  const copiar = novo('button', 'Copiar');
  copiar.id = 'yl-copiar';
  copiar.hidden = true;
  copiar.onclick = async () => {
    const titulo = limpar(document.querySelector('ytd-watch-flexy ytd-watch-metadata h1')?.textContent);
    const texto = [titulo, 'https://www.youtube.com/watch?v=' + painelLido.video, ...painelLido.paragrafos.map(p => p.texto)].join('\n\n');
    try { await navigator.clipboard.writeText(texto); copiar.textContent = 'Copiado'; }
    catch { copiar.textContent = 'Não copiou'; }
    setTimeout(() => { copiar.textContent = 'Copiar'; }, 2000);
  };
  const fechar = novo('button', '✕');
  fechar.setAttribute('aria-label', 'Fechar a transcrição');
  fechar.onclick = () => { fecharPainel(); document.getElementById('yl-transcrever')?.focus(); };

  const busca = criar('input', 'yl-achar');
  busca.type = 'search';
  busca.placeholder = 'Buscar no texto';
  busca.setAttribute('aria-label', 'Buscar no texto');
  busca.hidden = true;
  busca.oninput = () => mostrarParagrafos(busca.value);
  busca.onkeydown = e => e.stopPropagation();   // não aciona atalhos do YouTube

  const painel = criar('section', 'yl-painel-texto', criar('header', '', novo('h2', 'Transcrição'), copiar, fechar), busca, criar('div', 'yl-paragrafos'));
  painel.setAttribute('aria-label', 'Transcrição');
  // janela estreita e algumas versões do YouTube escondem a coluna da direita: aí o painel vai para baixo do título
  const direita = document.querySelector('ytd-watch-flexy #secondary-inner');
  if (direita?.offsetWidth && getComputedStyle(direita).visibility !== 'hidden') direita.prepend(painel);
  else document.querySelector('ytd-watch-flexy ytd-watch-metadata').after(painel);
  return painel;
}

// só os parágrafos que têm o termo, com ele marcado; sem termo, todos
function mostrarParagrafos(termo = '') {
  const lista = document.getElementById('yl-paragrafos');
  if (!lista || !painelLido) return;
  const alvo = semAcento(limpar(termo));
  const linhas = painelLido.paragrafos.flatMap(p => {
    const texto = novo('p', '');
    const base = semAcento(p.texto);
    let de = 0;
    for (let i = alvo ? base.indexOf(alvo) : -1; i >= 0; i = base.indexOf(alvo, de)) {
      texto.append(p.texto.slice(de, i), novo('mark', p.texto.slice(i, i + alvo.length)));
      de = i + alvo.length;
    }
    if (alvo && !de) return [];
    texto.append(p.texto.slice(de));
    const tempo = novo('button', p.tempo);
    tempo.title = 'Ir para este ponto do vídeo';
    tempo.onclick = () => irPara(p.tempo);
    return [criar('div', '', tempo, texto)];
  });
  lista.replaceChildren(...linhas.length ? linhas : [novo('p', 'Nenhum trecho com esse texto.')]);
}

async function alternarPainel() {
  if (document.getElementById('yl-painel-texto')) { fecharPainel(); return; }
  const video = videoAtual();
  const painel = montarPainel();
  document.getElementById('yl-transcrever').setAttribute('aria-expanded', true);
  const lista = painel.querySelector('#yl-paragrafos');
  if (painelLido?.video !== video) {
    lista.replaceChildren(novo('p', 'Lendo a transcrição...'));
    raiz.classList.add('yl-lendo');   // o painel do YouTube abre e fecha sem aparecer
    const trechos = await lerTranscricao();
    if (videoAtual() !== video) return;   // já trocou de vídeo
    raiz.classList.remove('yl-lendo');
    if (!trechos) { lista.replaceChildren(novo('p', 'Este vídeo não tem transcrição disponível.')); return; }
    painelLido = { video, paragrafos: emParagrafos(trechos) };
  }
  painel.querySelector('#yl-copiar').hidden = painel.querySelector('#yl-achar').hidden = false;
  mostrarParagrafos();
}

pronto.then(() => {
  if (!modoVideo) return;
  document.addEventListener('yt-navigate-finish', () => {
    raiz.classList.remove('yl-lendo');
    if (painelLido?.video !== videoAtual()) painelLido = null;
    fecharPainel();
  });
  setInterval(porBotaoTranscricao, 500);   // o YouTube pode redesenhar a barra e tirar o botão
});
```

#### `video.css` (novo)

```css
/* modo Vídeo: só o botão e o painel da transcrição; o resto é o YouTube como ele é */
html.yl-video {
  --yv-fundo: #fff; --yv-tinta: #0f0f0f; --yv-suave: #606060; --yv-linha: rgba(0, 0, 0, .12); --yv-toque: rgba(0, 0, 0, .06); --yv-marca: #065fd4; --yv-achado: #ffe58a; }
html.yl-video[dark] {
  --yv-fundo: #0f0f0f; --yv-tinta: #f1f1f1; --yv-suave: #aaa; --yv-linha: rgba(255, 255, 255, .2); --yv-toque: rgba(255, 255, 255, .1); --yv-marca: #3ea6ff; --yv-achado: #6b5a12; }

#yl-transcrever { flex: none; margin-right: 8px; }

/* enquanto lê, o painel do YouTube abre e fecha sem aparecer */
html.yl-video.yl-lendo ytd-watch-flexy ytd-engagement-panel-section-list-renderer { position: absolute !important; opacity: 0 !important; pointer-events: none; }

#yl-painel-texto { display: flex; flex-direction: column; max-height: min(600px, calc(100vh - 120px)); margin-bottom: 16px; box-sizing: border-box; overflow: hidden;
  border: 1px solid var(--yv-linha); border-radius: 12px; background: var(--yv-fundo); color: var(--yv-tinta); font: 14px/1.55 Roboto, Arial, sans-serif; }
#yl-painel-texto [hidden] { display: none; }
#yl-painel-texto header { display: flex; align-items: center; gap: 4px; padding: 8px 8px 8px 16px; }
#yl-painel-texto h2 { flex: 1; margin: 0; font-size: 16px; font-weight: 500; }
#yl-painel-texto header button { min-width: 32px; height: 32px; padding: 0 10px; border: 0; border-radius: 16px; background: none; font: inherit; color: var(--yv-suave); cursor: pointer; }
#yl-painel-texto header button:hover { background: var(--yv-toque); color: var(--yv-tinta); }
#yl-achar { margin: 0 16px 8px; padding: 7px 12px; border: 1px solid var(--yv-linha); border-radius: 8px; background: none; font: inherit; color: inherit; }
#yl-paragrafos { overflow-y: auto; padding: 4px 16px 16px; scrollbar-width: thin; }
#yl-paragrafos > div { display: grid; grid-template-columns: 58px minmax(0, 1fr); margin-top: 10px; }
#yl-paragrafos > div button { justify-self: start; align-self: start; padding: 0; border: 0; background: none; font: inherit; color: var(--yv-marca); cursor: pointer; }
#yl-paragrafos > div button:hover { text-decoration: underline; }
#yl-paragrafos p { margin: 0; overflow-wrap: anywhere; }
#yl-paragrafos mark { background: var(--yv-achado); color: inherit; }
#yl-painel-texto :focus-visible, #yl-transcrever:focus-visible { outline: 2px solid var(--yv-marca); outline-offset: 1px; }
```

#### `pagina.js` (trechos)

```js
// let ligado = true;
// Joao 23/12/2026
//
// Separa o modo Leitura do modo Vídeo
//
let ligado = true;       // modo leitura ligado
let modoVideo = false;   // YouTube normal, só com o botão Transcrição
//
```

```js
// const pronto = new Promise(ok => chrome.storage.local.get({ ligado: false }, r => {
//   aplicarEstado(r.ligado);
//   ok();
// }));
// Joao 23/12/2026
//
// Lê também o modo guardado
//
const pronto = new Promise(ok => chrome.storage.local.get({ ligado: false, modo: 'leitura' }, r => {
  modoVideo = r.ligado && r.modo === 'video';
  raiz.classList.toggle('yl-video', modoVideo);
  aplicarEstado(r.ligado && !modoVideo);
  ok();
}));
//
```

```js
// chrome.storage.onChanged.addListener(m => { if (m.ligado) location.reload(); });
// Joao 23/12/2026
//
// Recarrega também ao trocar de modo
//
chrome.storage.onChanged.addListener(m => { if (m.ligado || m.modo) location.reload(); });
//
```

```js
// async function lerTranscricao() {
//   const botao = await esperar(() =>
//     document.querySelector('ytd-video-description-transcript-section-renderer button'));
//   if (!botao) return null;
//   const altura = scrollY;
//   botao.click();
//   const video = new URLSearchParams(location.search).get('v');
//   const trechos = await esperar(() => {
//     const t = [...document.querySelectorAll(SEG)].map(e => e.textContent.trim()).filter(Boolean);
//     // ignora o texto que sobrou de outro vídeo; reabrir o mesmo vídeo vale
//     return t.length && (video === ultimoVideo || t.join(' ') !== ultimoTexto) ? t : null;
//   });
//   if (!trechos) return null;
//   ultimoTexto = trechos.join(' ');
//   ultimoVideo = video;
//   document.querySelector(SEG)?.closest('ytd-engagement-panel-section-list-renderer')
//     ?.querySelector('#visibility-button button')?.click();
//   scrollTo(0, altura);   // abrir a transcrição rola a página
//   return trechos;
// }
// Joao 23/12/2026
//
// Cada trecho da transcrição passa a trazer o tempo
//
const juntar = trechos => trechos.map(p => p.texto).join(' ');

// cada trecho: { texto, tempo }, com o tempo como o YouTube mostra ("1:12")
function lerTrecho(e) {
  const caixa = e.closest('ytd-transcript-segment-renderer, transcript-segment-view-model');
  const tempo = [...caixa?.querySelectorAll('.segment-timestamp, [class*="Timestamp"]') || []]
    .map(t => limpar(t.textContent)).find(t => /^\d+(:\d\d)+$/.test(t)) || '';
  return { texto: limpar(e.textContent), tempo };
}

async function lerTranscricao() {
  const botao = await esperar(() =>
    document.querySelector('ytd-video-description-transcript-section-renderer button'));
  if (!botao) return null;
  const altura = scrollY;
  botao.click();
  const video = new URLSearchParams(location.search).get('v');
  const trechos = await esperar(() => {
    const t = [...document.querySelectorAll(SEG)].map(lerTrecho).filter(p => p.texto);
    // ignora o texto que sobrou de outro vídeo; reabrir o mesmo vídeo vale
    return t.length && (video === ultimoVideo || juntar(t) !== ultimoTexto) ? t : null;
  });
  if (!trechos) return null;
  ultimoTexto = juntar(trechos);
  ultimoVideo = video;
  document.querySelector(SEG)?.closest('ytd-engagement-panel-section-list-renderer')
    ?.querySelector('#visibility-button button')?.click();
  scrollTo(0, altura);   // abrir a transcrição rola a página
  return trechos;
}
//
```

```js
// function emParagrafos(trechos) {
//   const paragrafos = [];
//   let resto = limpar(trechos.join(' '));
//   while (resto.length > 900) {
//     const frase = resto.slice(400, 900).search(/[.!?…]\s/);
//     const corte = frase >= 0 ? 401 + frase : resto.lastIndexOf(' ', 700);
//     paragrafos.push(resto.slice(0, corte).trim());
//     resto = resto.slice(corte).trim();
//   }
//   if (resto) paragrafos.push(resto);
//   return paragrafos;
// }
// Joao 23/12/2026
//
// Mesma quebra de antes, com o tempo em que cada parágrafo começa
//
function emParagrafos(trechos) {
  const paragrafos = [];
  const tudo = juntar(trechos);
  let i = 0, fimDoTrecho = trechos[0].texto.length;
  // o tempo do parágrafo é o do trecho em que ele começa
  const guardar = (de, ate) => {
    while (fimDoTrecho <= de && i < trechos.length - 1) fimDoTrecho += 1 + trechos[++i].texto.length;
    paragrafos.push({ texto: tudo.slice(de, ate).trim(), tempo: trechos[i].tempo });
  };
  let de = 0;
  while (tudo.length - de > 900) {
    const frase = tudo.slice(de + 400, de + 900).search(/[.!?…]\s/);
    const espaco = tudo.lastIndexOf(' ', de + 700);
    const corte = frase >= 0 ? de + 401 + frase : espaco > de ? espaco : de + 700;
    guardar(de, corte);
    de = corte + (tudo[corte] === ' ' ? 1 : 0);
  }
  if (de < tudo.length) guardar(de, tudo.length);
  return paragrafos;
}
//
```

```js
// Joao 23/12/2026
//
// Leva o vídeo até o tempo clicado
//
const emSegundos = tempo => tempo.split(':').reduce((s, n) => s * 60 + Number(n), 0);

// leva o vídeo até um tempo; se houver anúncio, espera ele acabar
let ultimaIda = 0;
async function irPara(tempo) {
  const endereco = location.search;
  const ida = ++ultimaIda;   // com dois cliques, vale o último
  const desistir = () => ida !== ultimaIda || location.search !== endereco;
  const v = await esperar(() => {
    const x = document.querySelector('#movie_player:not(.ad-showing) video');
    return desistir() || (x?.readyState ? x : null);
  }, 90000);
  if (desistir() || !v) return;
  v.currentTime = emSegundos(tempo);
  v.play();
}

// leva o vídeo até um tempo; se houver anúncio, espera ele acabar
let ultimaIda = 0;
async function irPara(tempo) {
  const endereco = location.search;
  const ida = ++ultimaIda;   // com dois cliques, vale o último
  const desistir = () => ida !== ultimaIda || location.search !== endereco;
  const v = await esperar(() => {
    const x = document.querySelector('#movie_player:not(.ad-showing) video');
    return desistir() || (x?.readyState ? x : null);
  }, 90000);
  if (desistir() || !v) return;
  v.currentTime = emSegundos(tempo);
  v.play();
}
//
```

#### `arquivo.js` (trechos, em `montarLinhas`)

```js
//   const bloco = (linhas, links) => {
//     if (cod) L.push(linha(parte('yl-c', '/**')));
//     linhas.forEach(t => L.push(linha(parte('yl-c', cod ? ' * ' : ''), ...(links ? comLinks(t, links, cod ? 'yl-c' : '') : [parte(cod ? 'yl-c' : '', t)]))));
//     if (cod) L.push(linha(parte('yl-c', ' */')));
//     L.push(vazia());
//   };
// Joao 23/12/2026
//
// Põe o tempo clicável no começo do parágrafo
//
  const tempoClicavel = tempo => {
    const b = novo('button', tempo);
    b.className = 'yl-tempo';
    b.title = 'Ver o vídeo a partir daqui';
    b.onclick = () => { if (!liberado) alternarVideo(); else scrollTo(0, 0); irPara(tempo); };
    return b;
  };
  const bloco = (linhas, links, tempo) => {
    if (cod) L.push(linha(parte('yl-c', '/**')));
    if (tempo) {
      // a primeira palavra da primeira linha é o tempo
      const [primeira, ...outras] = linhas;
      L.push(linha(parte('yl-c', cod ? ' * ' : ''), tempoClicavel(tempo), parte(cod ? 'yl-c' : '', primeira.slice(tempo.length))));
      linhas = outras;
    }
    linhas.forEach(t => L.push(linha(parte('yl-c', cod ? ' * ' : ''), ...(links ? comLinks(t, links, cod ? 'yl-c' : '') : [parte(cod ? 'yl-c' : '', t)]))));
    if (cod) L.push(linha(parte('yl-c', ' */')));
    L.push(vazia());
  };
//
```

```js
//   if (leitura?.estado === 'pronto') emParagrafos(leitura.trechos).forEach(p => bloco(quebrar(p, largura)));
// Joao 23/12/2026
//
// Passa o tempo de cada parágrafo
//
  if (leitura?.estado === 'pronto') emParagrafos(leitura.trechos).forEach(p => bloco(quebrar(p.tempo + ' ' + p.texto, largura), null, p.tempo));
//
```

#### `arquivo.css` (regras novas)

```css
/* Joao 23/12/2026: tempo clicável no começo do parágrafo */
#yl-caixa .yl-tempo { padding: 0; border: 0; background: none; font: inherit; color: var(--yl-suave); cursor: pointer; }
#yl-caixa .yl-tempo:hover { color: var(--yl-marca); text-decoration: underline; text-underline-offset: 3px; }
#yl-caixa .yl-tempo:focus-visible { outline: 1px solid var(--yl-marca); }

/* Joao 23/12/2026 */
/* faixa "Mais vídeos / Descrição / Comentários", que o YouTube mostra para parte dos usuários */
html:not(.yl-off) ytd-watch-flexy #fixed-side-menu { display: none !important; }
```

### Estado atual

- **Pronto e em uso:** versão 0.22, testada e aprovada em 23/12/2026.
- **Backups:** `backup\extensao-0.14\`, `0.16`, `0.17`, `0.19`, `0.21` e `0.22`. Para voltar a uma delas, remover a extensão em `edge://extensions` e carregar a pasta do backup.
- **GitHub:** a pasta `github\ReadTube\` está com a 0.22, o README e este histórico. O envio é feito pelo João, pelo navegador.
- **Limites conhecidos:** os mesmos dos capítulos anteriores; a tela de Shorts não tem o botão Transcrição.
- **Ideias, sem decisão:** salvar a transcrição em `.md`; continuar de onde parou; tempo de leitura; tirar marcas como `[música]`; setas do teclado nas listas; "Não tenho interesse" nas listas da Leitura.
