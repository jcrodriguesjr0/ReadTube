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
