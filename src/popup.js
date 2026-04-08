const openListBtn = document.getElementById('openListBtn');
const openSettingsBtn = document.getElementById('openSettingsBtn');

openListBtn.addEventListener('click', () => {
  const url = chrome.runtime.getURL('src/word-list.html');
  chrome.tabs.create({ url });
});

openSettingsBtn.addEventListener('click', () => {
  chrome.runtime.openOptionsPage();
});
