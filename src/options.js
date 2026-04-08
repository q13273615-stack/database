const notionTokenInput = document.getElementById('notionToken');
const databaseIdInput = document.getElementById('databaseId');
const openaiKeyInput = document.getElementById('openaiKey');
const saveNotionBtn = document.getElementById('saveNotionBtn');
const testNotionBtn = document.getElementById('testNotionBtn');
const saveOpenaiBtn = document.getElementById('saveOpenaiBtn');
const testOpenaiBtn = document.getElementById('testOpenaiBtn');
const notionStatus = document.getElementById('notionStatus');
const openaiStatus = document.getElementById('openaiStatus');

function loadSettings() {
  chrome.storage.local.get(['notionToken', 'databaseId', 'openaiKey'], result => {
    if (result.notionToken) notionTokenInput.value = result.notionToken;
    if (result.databaseId) databaseIdInput.value = result.databaseId;
    if (result.openaiKey) openaiKeyInput.value = result.openaiKey;
  });
}

function showStatus(element, message, type = 'info') {
  element.textContent = message;
  element.className = `status show ${type}`;
  if (type !== 'loading') {
    setTimeout(() => element.classList.remove('show'), 4000);
  }
}

saveNotionBtn.addEventListener('click', () => {
  const token = notionTokenInput.value.trim();
  const dbId = databaseIdInput.value.trim();
  if (!token || !dbId) {
    showStatus(notionStatus, '❌ 請填入 Token 和 Database ID', 'error');
    return;
  }
  chrome.storage.local.set({ notionToken: token, databaseId: dbId }, () => {
    showStatus(notionStatus, '✅ 設置已保存', 'success');
  });
});

testNotionBtn.addEventListener('click', async () => {
  const token = notionTokenInput.value.trim();
  const dbId = databaseIdInput.value.trim();
  if (!token || !dbId) {
    showStatus(notionStatus, '❌ 請先填入 Token 和 ID', 'error');
    return;
  }
  showStatus(notionStatus, '⏳ 測試中...', 'loading');
  try {
    const client = new NotionClient(token, dbId);
    const result = await client.testConnection();
    if (result.success) {
      showStatus(notionStatus, `✅ ${result.message}`, 'success');
    } else {
      showStatus(notionStatus, `❌ ${result.message}`, 'error');
    }
  } catch (error) {
    showStatus(notionStatus, `❌ ${error.message}`, 'error');
  }
});

saveOpenaiBtn.addEventListener('click', () => {
  const key = openaiKeyInput.value.trim();
  if (!key) {
    showStatus(openaiStatus, '❌ 請輸入 OpenAI Key', 'error');
    return;
  }
  chrome.storage.local.set({ openaiKey: key }, () => {
    showStatus(openaiStatus, '✅ 設置已保存', 'success');
  });
});

testOpenaiBtn.addEventListener('click', async () => {
  const key = openaiKeyInput.value.trim();
  if (!key) {
    showStatus(openaiStatus, '❌ 請先填入 Key', 'error');
    return;
  }
  showStatus(openaiStatus, '⏳ 測試中...', 'loading');
  try {
    const client = new OpenAIClient(key);
    const result = await client.testConnection();
    if (result.success) {
      showStatus(openaiStatus, `✅ ${result.message}`, 'success');
    } else {
      showStatus(openaiStatus, `❌ ${result.message}`, 'error');
    }
  } catch (error) {
    showStatus(openaiStatus, `❌ ${error.message}`, 'error');
  }
});

loadSettings();
