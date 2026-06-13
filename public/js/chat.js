/**
 * Chat Controller for MindEase.
 * Manages conversation streams, handles chat histories, renders markdown logs safely,
 * and maintains sliding context windows for the Aura chatbot model.
 */

document.addEventListener('DOMContentLoaded', () => {
  const chatForm = document.getElementById('chat-form');
  const chatInput = document.getElementById('txt-chat-input');
  const chatMessages = document.getElementById('chat-messages');
  const suggestionButtons = document.querySelectorAll('.chat-suggestion-btn');

  /**
   * Conversation context stream history (Array of message objects).
   * @type {Array<{role: ('user'|'assistant'), content: string}>}
   */
  let messageHistory = JSON.parse(localStorage.getItem('mindease_chat_history')) || [
    {
      role: 'assistant',
      content: "Hello! I am Aura, your mental well-being companion. 💜 Exam prep can be a rollercoaster of pressure, anxiety, and sleepless nights.\n\nWhether you're stressed about a mock test score, struggling to focus on a subject, or just need to vent without judgment—I am here. How are you feeling today?"
    }
  ];

  /**
   * Initializes bindings, renders session caches, and hooks form submissions.
   * @returns {void}
   */
  function initChat() {
    renderHistory();
    setupSuggestions();
    chatForm.addEventListener('submit', handleFormSubmit);
  }

  /**
   * Renders the cached dialog steps onto the chat stream view.
   * @returns {void}
   */
  function renderHistory() {
    chatMessages.innerHTML = '';
    messageHistory.forEach(msg => {
      appendMessageUI(msg.role, msg.content);
    });
    scrollToBottom();
  }

  /**
   * Configures event listeners on suggested prompt chips, sanitizing inputs.
   * @returns {void}
   */
  function setupSuggestions() {
    suggestionButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        const text = btn.textContent.trim();
        // Remove emoji wrappers to present clean text queries to Aura
        const cleanedText = text.replace(/[\uE000-\uF8FF]|\uD83C[\uDC00-\uDFFF]|\uD83D[\uDC00-\uDFFF]|[\u2011-\u26FF]|\uD83E[\uDD10-\uDDFF]/g, '').trim();
        sendMessage(cleanedText);
      });
    });
  }

  /**
   * Form event listener mapping submits onto the messaging pipeline.
   * @param {Event} e - The HTML form submission event.
   * @returns {void}
   */
  function handleFormSubmit(e) {
    e.preventDefault();
    const text = chatInput.value.trim();
    if (!text) return;
    sendMessage(text);
    chatInput.value = '';
  }

  /**
   * Core controller function coordinating chat queries and responses.
   * Sends user query, appends typing blocks, processes replies, and saves to localStorage.
   * @param {string} text - Cleaned user message string.
   * @returns {Promise<void>}
   */
  async function sendMessage(text) {
    const userMsg = { role: 'user', content: text };
    messageHistory.push(userMsg);
    appendMessageUI('user', text);
    scrollToBottom();

    // Use a sliding window of the last 12 messages for model context memory
    const examType = localStorage.getItem('mindease_exam_type') || 'JEE';
    const slidingWindow = messageHistory.slice(-12);

    const typingInd = appendTypingIndicator();
    scrollToBottom();

    try {
      const data = await window.Api.chat(slidingWindow, examType);
      
      typingInd.remove();

      const assistantMsg = { role: 'assistant', content: data.reply };
      messageHistory.push(assistantMsg);
      appendMessageUI('assistant', data.reply);
      
      localStorage.setItem('mindease_chat_history', JSON.stringify(messageHistory));

      if (window.incrementStreak) {
        window.incrementStreak();
      }
    } catch (error) {
      console.error('Chat thread failed to process message:', error);
      typingInd.remove();
      appendMessageUI('assistant', `⚠️ Sorry, I ran into an error connecting to my core. Please make sure your Gemini API Key is entered correctly in Settings. Error: ${error.message}`);
    }

    scrollToBottom();
  }

  /**
   * Creates and appends a structured message bubble element into the DOM list.
   * @param {('user'|'assistant')} role - The role sender.
   * @param {string} content - Raw message response string (containing potential markdown).
   * @returns {void}
   */
  function appendMessageUI(role, content) {
    const msgDiv = document.createElement('div');
    msgDiv.className = `message ${role}`;

    const bubble = document.createElement('div');
    bubble.className = 'message-bubble';
    bubble.innerHTML = formatMessageText(content);
    
    msgDiv.appendChild(bubble);
    chatMessages.appendChild(msgDiv);
  }

  /**
   * Creates and appends a typing indicator placeholder bubble to simulate active thinking.
   * @returns {HTMLElement} The created DOM element wrapper.
   */
  function appendTypingIndicator() {
    const msgDiv = document.createElement('div');
    msgDiv.className = 'message assistant typing-indicator';
    msgDiv.innerHTML = `
      <div class="message-bubble">
        <span class="dot"></span>
        <span class="dot"></span>
        <span class="dot"></span>
      </div>
    `;
    chatMessages.appendChild(msgDiv);
    return msgDiv;
  }

  /**
   * Scrolls the messages list element smoothly down to the latest bubble step.
   * @returns {void}
   */
  function scrollToBottom() {
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }

  /**
   * Parses Markdown bold/italic flags and links safely into HTML strings,
   * avoiding XSS code execution by escaping the input before translation.
   * @param {string} text - Raw string.
   * @returns {string} Safe HTML formatted string.
   */
  function formatMessageText(text) {
    let escaped = text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");

    escaped = escaped.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    escaped = escaped.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    escaped = escaped.replace(/\*([^*]+)\*/g, '<em>$1</em>');

    return escaped;
  }

  initChat();
});
