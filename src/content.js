/**
 * Content Script - OCR and word extraction
 */

let ocrMode = false;
let isDrawing = false;
let startX = 0;
let startY = 0;
let canvas = null;
let ctx = null;

function initOCRMode() {
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.id = 'ocr-selection-canvas';
    canvas.style.position = 'fixed';
    canvas.style.top = '0';
    canvas.style.left = '0';
    canvas.style.zIndex = '2147483647';
    canvas.style.cursor = 'crosshair';
    document.body.appendChild(canvas);
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    ctx = canvas.getContext('2d');
  }
  canvas.style.display = 'block';
  canvas.addEventListener('mousedown', startSelection);
  canvas.addEventListener('mousemove', performSelection);
  canvas.addEventListener('mouseup', endSelection);
  canvas.addEventListener('keydown', handleKeyDown);
  ocrMode = true;
}

function exitOCRMode() {
  if (canvas) {
    canvas.style.display = 'none';
    canvas.removeEventListener('mousedown', startSelection);
    canvas.removeEventListener('mousemove', performSelection);
    canvas.removeEventListener('mouseup', endSelection);
  }
  ocrMode = false;
  isDrawing = false;
}

function startSelection(event) {
  if (!ocrMode) return;
  isDrawing = true;
  startX = event.clientX;
  startY = event.clientY;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
}

function performSelection(event) {
  if (!ocrMode || !isDrawing) return;
  const currentX = event.clientX;
  const currentY = event.clientY;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = 'rgba(102, 126, 234, 0.1)';
  ctx.fillRect(Math.min(startX, currentX), Math.min(startY, currentY), Math.abs(currentX - startX), Math.abs(currentY - startY));
  ctx.strokeStyle = '#667eea';
  ctx.lineWidth = 2;
  ctx.strokeRect(Math.min(startX, currentX), Math.min(startY, currentY), Math.abs(currentX - startX), Math.abs(currentY - startY));
}

async function endSelection(event) {
  if (!ocrMode || !isDrawing) {
    isDrawing = false;
    return;
  }
  isDrawing = false;
  const endX = event.clientX;
  const endY = event.clientY;
  const x = Math.min(startX, endX);
  const y = Math.min(startY, endY);
  const width = Math.abs(endX - startX);
  const height = Math.abs(endY - startY);

  if (width < 10 || height < 10) return;

  try {
    showToast('正在识别文字...');
    const imageData = await captureRegion(x, y, width, height);
    const { data: { text } } = await Tesseract.recognize(imageData, 'eng', { logger: m => console.log('OCR:', m) });
    const recognizedText = text.trim();
    if (!recognizedText) {
      showToast('未识别到文字');
      return;
    }
    const words = recognizedText.split(/[\s\n.,!?;:\-—]+/).filter(w => /^[a-zA-Z]+$/.test(w));
    if (words.length === 0) {
      showToast('未识别到英文单词');
      return;
    }
    const selectedWord = await showWordSelection(words);
    if (selectedWord) {
      await saveWord(selectedWord);
    }
  } catch (error) {
    console.error('OCR 错误:', error);
    showToast(`识别失败: ${error.message}`);
  }
}

async function captureRegion(x, y, width, height) {
  return new Promise(resolve => {
    html2canvas(document.body, { allowTaint: true, useCORS: true, x, y, width, height }).then(canvas => {
      const imageData = canvas.toDataURL('image/png');
      resolve(imageData);
    });
  });
}

function showWordSelection(words) {
  return new Promise(resolve => {
    const uniqueWords = [...new Set(words.map(w => w.toLowerCase()))];
    const menu = document.createElement('div');
    menu.style.cssText = 'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);background:white;border-radius:10px;box-shadow:0 10px 40px rgba(0,0,0,0.2);z-index:2147483648;max-height:400px;overflow-y:auto;min-width:300px;';
    
    const title = document.createElement('div');
    title.textContent = '选择要保存的单词';
    title.style.cssText = 'padding:15px;border-bottom:1px solid #eee;font-weight:600;';
    menu.appendChild(title);

    uniqueWords.forEach(word => {
      const item = document.createElement('div');
      item.textContent = word;
      item.style.cssText = 'padding:10px 15px;cursor:pointer;transition:background 0.2s;border-bottom:1px solid #f0f0f0;';
      item.addEventListener('mouseenter', () => item.style.background = '#f5f5f5');
      item.addEventListener('mouseleave', () => item.style.background = 'transparent');
      item.addEventListener('click', () => {
        document.body.removeChild(menu);
        exitOCRMode();
        resolve(word);
      });
      menu.appendChild(item);
    });

    const cancelBtn = document.createElement('div');
    cancelBtn.textContent = '取消';
    cancelBtn.style.cssText = 'padding:12px 15px;text-align:center;background:#f0f0f0;cursor:pointer;border-radius:0 0 10px 10px;font-weight:500;';
    cancelBtn.addEventListener('click', () => {
      document.body.removeChild(menu);
      exitOCRMode();
      resolve(null);
    });
    menu.appendChild(cancelBtn);
    document.body.appendChild(menu);
  });
}

async function saveWord(word) {
  try {
    const response = await new Promise((resolve, reject) => {
      chrome.runtime.sendMessage({ action: 'saveWord', data: { word } }, response => {
        if (chrome.runtime.lastError) reject(chrome.runtime.lastError);
        else resolve(response);
      });
    });
    if (response.success) {
      showToast(`✅ 已保存单词: ${response.result.wordInfo.word}`);
    } else {
      showToast(`❌ 保存失败: ${response.error}`);
    }
  } catch (error) {
    console.error('Error saving word:', error);
    showToast(`❌ 错误: ${error.message}`);
  }
}

function handleKeyDown(event) {
  if (event.key === 'Escape' && ocrMode) {
    exitOCRMode();
  }
}

function showToast(message) {
  const toast = document.createElement('div');
  toast.textContent = message;
  toast.style.cssText = 'position:fixed;bottom:20px;right:20px;background:rgba(0,0,0,0.8);color:white;padding:12px 20px;border-radius:6px;z-index:2147483647;font-size:14px;';
  document.body.appendChild(toast);
  setTimeout(() => document.body.removeChild(toast), 3000);
}

chrome.runtime.onMessage.addListener(request => {
  if (request.action === 'startOCR') {
    initOCRMode();
    showToast('OCR 模式已启用。使用 ESC 键退出。拖曳滑鼠绘制矩形来选择文本。');
  }
});

document.addEventListener('keydown', event => {
  if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toUpperCase() === 'O') {
    event.preventDefault();
    if (!ocrMode) {
      initOCRMode();
      showToast('OCR 模式已启用。拖曳滑鼠绘制矩形来选择文本。');
    }
  }
});

function loadTesseract() {
  const script = document.createElement('script');
  script.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.0.0/dist/tesseract.min.js';
  script.async = true;
  document.head.appendChild(script);
}

function loadHtml2Canvas() {
  const script = document.createElement('script');
  script.src = 'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js';
  script.async = true;
  document.head.appendChild(script);
}

loadTesseract();
loadHtml2Canvas();
