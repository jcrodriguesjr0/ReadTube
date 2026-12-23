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
