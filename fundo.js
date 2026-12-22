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
