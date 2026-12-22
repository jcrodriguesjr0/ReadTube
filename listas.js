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
