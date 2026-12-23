const raiz = document.documentElement;
let ligado = true;       // modo leitura ligado
let modoVideo = false;   // YouTube normal, só com o botão Transcrição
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
const pronto = new Promise(ok => chrome.storage.local.get({ ligado: false, modo: 'leitura' }, r => {
  modoVideo = r.ligado && r.modo === 'video';
  raiz.classList.toggle('yl-video', modoVideo);
  aplicarEstado(r.ligado && !modoVideo);
  ok();
}));
pronto.then(() => {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', vigiarAba);
  else vigiarAba();
});
// recarrega ao ligar, desligar ou trocar de modo: assim o tema, o player e o texto entram sempre inteiros
chrome.storage.onChanged.addListener(m => { if (m.ligado || m.modo) location.reload(); });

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

// quebra no fim de uma frase, entre 400 e 900 letras; sem pontuação, quebra perto de 700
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
