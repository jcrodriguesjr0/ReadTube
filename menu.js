// menu do ícone, com a extensão ligada: trocar de modo ou desligar
const escolher = async novo => { await chrome.storage.local.set(novo); window.close(); };

chrome.storage.local.get({ modo: 'leitura' }).then(({ modo }) => {
  document.querySelectorAll('[data-modo]').forEach(b => {
    b.setAttribute('aria-checked', b.dataset.modo === modo);
    b.onclick = () => escolher({ modo: b.dataset.modo });
  });
});
document.getElementById('desligar').onclick = () => escolher({ ligado: false });
