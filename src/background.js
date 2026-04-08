/**
 * Background Service Worker
 */

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'enableOCR',
    title: '启用 OCR 提取英文单词',
    contexts: ['page']
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'enableOCR') {
    chrome.tabs.sendMessage(tab.id, { action: 'startOCR' }).catch(err => console.log('Error:', err));
  }
});

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'saveWord') {
    handleSaveWord(request.data, sender.tab).then(result => {
      sendResponse({ success: true, result });
    }).catch(error => {
      sendResponse({ success: false, error: error.message });
    });
    return true;
  }
  if (request.action === 'getSettings') {
    chrome.storage.local.get(['notionToken', 'databaseId', 'openaiKey'], result => {
      sendResponse(result);
    });
    return true;
  }
});

async function handleSaveWord(data, tab) {
  const settings = await new Promise(resolve => {
    chrome.storage.local.get(['notionToken', 'databaseId', 'openaiKey'], resolve);
  });

  if (!settings.notionToken || !settings.databaseId) {
    throw new Error('请先配置 Notion API Token 和 Database ID');
  }
  if (!settings.openaiKey) {
    throw new Error('请先配置 OpenAI API Key');
  }

  const openaiClient = new OpenAIClient(settings.openaiKey);
  const wordInfo = await openaiClient.analyzeWord(data.word);

  const notionClient = new NotionClient(settings.notionToken, settings.databaseId);
  const result = await notionClient.createWordPage({
    word: wordInfo.word,
    chinese: wordInfo.chinese,
    partOfSpeech: wordInfo.partOfSpeech,
    synonyms: wordInfo.synonyms,
    antonyms: wordInfo.antonyms,
    phrases: wordInfo.phrases,
    examples: wordInfo.examples || []
  });

  return { success: true, wordInfo, pageId: result.id };
}
