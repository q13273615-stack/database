/**
 * NotionClient - Notion API 集成
 */
class NotionClient {
  constructor(apiKey, databaseId) {
    this.apiKey = apiKey;
    this.databaseId = databaseId;
    this.baseUrl = 'https://api.notion.com/v1';
    this.headers = {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'Notion-Version': '2022-06-28'
    };
  }

  async createWordPage(wordData) {
    const { word, chinese, partOfSpeech, synonyms, antonyms, phrases, examples } = wordData;
    try {
      const mainPage = await this._createPage(word, chinese);
      const pageId = mainPage.id;
      await this._addDetailBlocks(pageId, { partOfSpeech, synonyms, antonyms, phrases, examples });
      return mainPage;
    } catch (error) {
      console.error('Error creating word page:', error);
      throw error;
    }
  }

  async _createPage(word, chinese) {
    const response = await fetch(`${this.baseUrl}/pages`, {
      method: 'POST',
      headers: this.headers,
      body: JSON.stringify({
        parent: { database_id: this.databaseId },
        properties: {
          'Word': { title: [{ text: { content: word } }] },
          'Chinese': { rich_text: [{ text: { content: chinese } }] }
        }
      })
    });
    if (!response.ok) {
      const error = await response.json();
      throw new Error(`Failed to create page: ${error.message}`);
    }
    return response.json();
  }

  async _addDetailBlocks(pageId, details) {
    const { partOfSpeech, synonyms, antonyms, phrases, examples } = details;
    const blocks = [];

    if (partOfSpeech) {
      blocks.push({
        type: 'toggle',
        toggle: {
          rich_text: [{ text: { content: `📝 词性: ${partOfSpeech}` } }],
          children: [{ type: 'paragraph', paragraph: { rich_text: [{ text: { content: partOfSpeech } }] } }]
        }
      });
    }

    if (synonyms || antonyms) {
      const content = [synonyms ? `同义词: ${synonyms}` : '', antonyms ? `反义词: ${antonyms}` : ''].filter(Boolean).join('\n');
      blocks.push({
        type: 'toggle',
        toggle: {
          rich_text: [{ text: { content: '🔄 同义词/反义词' } }],
          children: [{ type: 'paragraph', paragraph: { rich_text: [{ text: { content } }] } }]
        }
      });
    }

    if (phrases) {
      blocks.push({
        type: 'toggle',
        toggle: {
          rich_text: [{ text: { content: '📌 相关短语' } }],
          children: [{ type: 'paragraph', paragraph: { rich_text: [{ text: { content: phrases } }] } }]
        }
      });
    }

    for (const block of blocks) {
      await this._appendBlockToPage(pageId, block);
    }
  }

  async _appendBlockToPage(pageId, block) {
    const response = await fetch(`${this.baseUrl}/blocks/${pageId}/children`, {
      method: 'PATCH',
      headers: this.headers,
      body: JSON.stringify({ children: [block] })
    });
    if (!response.ok) {
      const error = await response.json();
      throw new Error(`Failed to append block: ${error.message}`);
    }
    return response.json();
  }

  async getAllPages() {
    try {
      const response = await fetch(`${this.baseUrl}/databases/${this.databaseId}/query`, {
        method: 'POST',
        headers: this.headers,
        body: JSON.stringify({ sorts: [{ property: 'CreatedTime', direction: 'descending' }] })
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(`Failed to query database: ${error.message}`);
      }
      return response.json();
    } catch (error) {
      console.error('Error fetching pages:', error);
      throw error;
    }
  }

  async deletePage(pageId) {
    try {
      const response = await fetch(`${this.baseUrl}/pages/${pageId}`, {
        method: 'PATCH',
        headers: this.headers,
        body: JSON.stringify({ archived: true })
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(`Failed to delete page: ${error.message}`);
      }
      return response.json();
    } catch (error) {
      console.error('Error deleting page:', error);
      throw error;
    }
  }

  async updatePageProperty(pageId, properties) {
    try {
      const response = await fetch(`${this.baseUrl}/pages/${pageId}`, {
        method: 'PATCH',
        headers: this.headers,
        body: JSON.stringify({ properties })
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(`Failed to update page: ${error.message}`);
      }
      return response.json();
    } catch (error) {
      console.error('Error updating page:', error);
      throw error;
    }
  }

  async testConnection() {
    try {
      const response = await fetch(`${this.baseUrl}/databases/${this.databaseId}`, {
        method: 'GET',
        headers: this.headers
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(`Connection failed: ${error.message}`);
      }
      const database = await response.json();
      return { success: true, message: `Connected to database`, database };
    } catch (error) {
      console.error('Error testing connection:', error);
      return { success: false, message: error.message };
    }
  }
}

/**
 * OpenAIClient - OpenAI API 集成
 */
class OpenAIClient {
  constructor(apiKey) {
    this.apiKey = apiKey;
    this.baseUrl = 'https://api.openai.com/v1';
  }

  async analyzeWord(word) {
    const prompt = `分析英文单词: ${word}
返回 JSON 格式（不要 markdown 代码块）:
{"chinese": "翻译", "partOfSpeech": "词性", "synonyms": "同义词", "antonyms": "反义词", "phrases": "短语", "examples": [{"english": "例句", "chinese": "翻译"}]}`;

    try {
      const response = await fetch(`${this.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${this.apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'gpt-3.5-turbo', messages: [{ role: 'user', content: prompt }], temperature: 0.7 })
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(`OpenAI API error: ${error.error?.message || error.message}`);
      }

      const data = await response.json();
      const content = data.choices[0].message.content.trim();
      const wordInfo = JSON.parse(content);
      wordInfo.word = word;
      return wordInfo;
    } catch (error) {
      console.error('Error analyzing word:', error);
      throw error;
    }
  }

  async testConnection() {
    try {
      const response = await fetch(`${this.baseUrl}/models`, {
        method: 'GET',
        headers: { 'Authorization': `Bearer ${this.apiKey}` }
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(`Connection failed: ${error.error?.message || error.message}`);
      }
      return { success: true, message: 'OpenAI API connection successful' };
    } catch (error) {
      console.error('Error testing OpenAI connection:', error);
      return { success: false, message: error.message };
    }
  }
}
