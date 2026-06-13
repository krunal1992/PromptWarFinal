/**
 * Client-Side API Handler module for MindEase.
 * Manages communication with backend Express endpoints and API key configuration caches.
 * @namespace Api
 */
const Api = {
  
  /**
   * Retrieves the fallback Gemini API Key stored in the browser's local storage.
   * @memberof Api
   * @returns {string} The cached API key, or an empty string if not set.
   */
  getLocalApiKey() {
    return localStorage.getItem('mindease_api_key') || '';
  },

  /**
   * Caches or deletes the fallback Gemini API Key in the browser's local storage.
   * @memberof Api
   * @param {string} key - The API key string. Passing an empty/null value clears the key.
   */
  setLocalApiKey(key) {
    if (key) {
      localStorage.setItem('mindease_api_key', key.trim());
    } else {
      localStorage.removeItem('mindease_api_key');
    }
  },

  /**
   * Performs an asynchronous POST request to the specified local API endpoint.
   * Automatically appends the local API key headers if configured in local storage.
   * @memberof Api
   * @param {string} endpoint - The target API url path (e.g. '/api/chat').
   * @param {Object} body - The JSON-serializable request payload object.
   * @returns {Promise<Object>} Responds with the parsed response object.
   * @throws {Error} Throws if the request encounters network issues or returns a non-2xx code.
   */
  async request(endpoint, body) {
    const apiKey = this.getLocalApiKey();
    const headers = {
      'Content-Type': 'application/json',
    };

    if (apiKey) {
      headers['x-api-key'] = apiKey;
    }

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(body)
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `Request failed with status ${response.status}`);
      }

      return await response.json();
    } catch (err) {
      console.error(`Fetch API request failed [${endpoint}]:`, err.message);
      throw err;
    }
  },

  /**
   * Sends a daily student journal log to the AI analysis endpoint.
   * @memberof Api
   * @param {string} journalText - Open-ended thoughts written by the student.
   * @param {number} moodRating - Subjective mood score (integer 1 to 5).
   * @param {string} examType - The competitive target exam code (e.g. 'JEE').
   * @returns {Promise<Object>} The structured analysis metrics object.
   */
  async analyzeJournal(journalText, moodRating, examType) {
    return this.request('/api/analyze-journal', {
      journalText,
      moodRating,
      examType
    });
  },

  /**
   * Sends the current conversation context list to the empathetic counselor AI companion.
   * @memberof Api
   * @param {Array<Object>} messages - Array of past dialog bubbles: [{role: 'user'|'assistant', content: string}].
   * @param {string} examType - The competitive target exam code (e.g. 'NEET').
   * @returns {Promise<Object>} Contains the reply text and safety flags.
   */
  async chat(messages, examType) {
    return this.request('/api/chat', {
      messages,
      examType
    });
  }
};

window.Api = Api;
