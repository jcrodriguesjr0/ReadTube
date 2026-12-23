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
  const largura = cod ? max - 3 : max;
  if (leitura?.estado === 'pronto') emParagrafos(leitura.trechos).forEach(p => bloco(quebrar(p.tempo + ' ' + p.texto, largura), null, p.tempo));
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
  if (!liberado && document.fullscreenElement) document.exitFullscreen();
  atualizarIde();
}

// Ctrl+Espaço abre e fecha o vídeo; o YouTube não recebe a tecla, nem ao soltar (o espaço pausa o vídeo)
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
