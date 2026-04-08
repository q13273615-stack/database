const wordList = document.getElementById('wordList');
const loadingState = document.getElementById('loadingState');
const emptyState = document.getElementById('emptyState');
const errorContainer = document.getElementById('errorContainer');
const searchInput = document.getElementById('searchInput');

let allWords = [];
let notionClient = null;

async function initializePage() {
  try {
    const settings = await new Promise(resolve => { chrome.storage.local.get(['notionToken', 'databaseId'], resolve); });
    if (!settings.notionToken || !settings.databaseId) {
      showError('請先在設定頁面配置 Notion Token 和 Database ID');
      return;
    }
    notionClient = new NotionClient(settings.notionToken, settings.databaseId);
    await loadWords();
  } catch (error) {
    showError(`初始化失敗: ${error.message}`);
  }
}

async function loadWords() {
  try {
    loadingState.style.display = 'block';
    wordList.style.display = 'none';
    const response = await notionClient.getAllPages();
    allWords = response.results.map(page => ({
      id: page.id,
      word: page.properties.Word?.title?.[0]?.plain_text || '',
      chinese: page.properties.Chinese?.rich_text?.[0]?.plain_text || '',
      partOfSpeech: page.properties.PartOfSpeech?.rich_text?.[0]?.plain_text || '',
      isPinned: page.properties.IsPinned?.checkbox || false
    }));
    allWords.sort((a, b) => {
      if (a.isPinned !== b.isPinned) return b.isPinned ? 1 : -1;
      return 0;
    });
    loadingState.style.display = 'none';
    if (allWords.length === 0) {
      emptyState.style.display = 'block';
    } else {
      wordList.style.display = 'block';
      renderWords(allWords);
    }
  } catch (error) {
    loadingState.style.display = 'none';
    showError(`加載失敗: ${error.message}`);
  }
}

function renderWords(words) {
  wordList.innerHTML = words.map(word => `
    <div class="word-card" data-id="${word.id}">
      <div class="card-header">
        <div><div class="word">${word.word}</div><div class="chinese">${word.chinese}</div></div>
        <div class="card-actions">
          <button class="action-btn btn-pin" data-pin="${word.id}">⭐</button>
          <button class="action-btn btn-delete" data-delete="${word.id}">🗑️</button>
        </div>
      </div>
      <div class="card-content">
        ${word.partOfSpeech ? `<div class="section-title">詞性: ${word.partOfSpeech}</div>` : ''}
      </div>
    </div>
  `).join('');

  document.querySelectorAll('.card-header').forEach(header => {
    header.addEventListener('click', e => {
      const content = e.currentTarget.nextElementSibling;
      content.classList.toggle('expanded');
    });
  });

  document.querySelectorAll('.btn-delete').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const id = btn.dataset.delete;
      const word = allWords.find(w => w.id === id);
      if (confirm(`確定要刪除 "${word.word}"?`)) {
        try {
          await notionClient.deletePage(id);
          allWords = allWords.filter(w => w.id !== id);
          if (allWords.length === 0) {
            emptyState.style.display = 'block';
            wordList.style.display = 'none';
          } else {
            renderWords(allWords);
          }
        } catch (error) {
          showError(`刪除失敗: ${error.message}`);
        }
      }
    });
  });

  document.querySelectorAll('.btn-pin').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const id = btn.dataset.pin;
      const word = allWords.find(w => w.id === id);
      try {
        await notionClient.updatePageProperty(id, { IsPinned: { checkbox: !word.isPinned } });
        word.isPinned = !word.isPinned;
        allWords.sort((a, b) => {
          if (a.isPinned !== b.isPinned) return b.isPinned ? 1 : -1;
          return 0;
        });
        renderWords(allWords);
      } catch (error) {
        showError(`置頂失敗: ${error.message}`);
      }
    });
  });
}

searchInput.addEventListener('input', e => {
  const query = e.target.value.toLowerCase();
  const filtered = allWords.filter(w => w.word.toLowerCase().includes(query) || w.chinese.toLowerCase().includes(query));
  renderWords(filtered);
});

function showError(message) {
  errorContainer.innerHTML = `<div class="error-message">${message}</div>`;
  loadingState.style.display = 'none';
  emptyState.style.display = 'none';
  wordList.style.display = 'none';
}

initializePage();
