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
  ver.title = 'Ctrl+Espaço';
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
  aplicarTema();   // o <body> pode ainda não existir na primeira chamada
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
  if (!ligado) return;
  raiz.toggleAttribute('dark', tema === 'escuro');
  // para parte dos usuários o YouTube manda uma paleta clara que vence o tema escuro do <html>; no <body> o escuro volta a valer
  document.body?.toggleAttribute('dark', tema === 'escuro');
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
