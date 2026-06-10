/* ======================================================
   LUMINA — AI COACH PAGE (CHAT)
   js/pages/ai-coach.js
====================================================== */

let chatContext = null; // Selected material for context
let isAISending = false;

function renderAICoach() {
  const el = document.getElementById('page-ai-coach');
  const materials = LuminaState.materials;
  const user = LuminaState.user;

  const contextListHTML = materials.map(m => `
    <div class="context-item ${chatContext?.id === m.id ? 'active' : ''}" onclick="setChatContext('${m.id}')">
      <span>${getSubjectIcon(m.subject)}</span>
      <span>${escapeHtml(truncate(m.title, 30))}</span>
    </div>
  `).join('') || `<p style="font-size:0.8rem;color:var(--text-muted);padding:8px;">No materials yet</p>`;

  // Build initial messages
  const initialMessages = LuminaState.chatMessages.length > 0 ? '' : `
    <div class="chat-message ai">
      <div class="chat-avatar ai">AI</div>
      <div class="chat-bubble">
        Hey ${escapeHtml(user?.name || 'there')}! I'm Lumina, your personal AI study coach.
        I'm here to help you understand concepts, create study plans, quiz you, and keep you motivated.
        <br><br>
        You can ask me anything — from explaining a tricky concept to helping you plan your week.
        ${chatContext ? `<br><br>I can see you've selected <strong>${escapeHtml(chatContext?.title || '')}</strong> as context, so I'll use that to inform my answers!` : `<br><br>Select a material from the left to give me context, or just ask away!`}
      </div>
    </div>
  `;

  const savedMessages = LuminaState.chatMessages.map(m => `
    <div class="chat-message ${m.role === 'user' ? 'user' : 'ai'}">
      <div class="chat-avatar ${m.role === 'user' ? 'user' : 'ai'}">${m.role === 'user' ? (user?.name?.[0] || 'U') : 'AI'}</div>
      <div class="chat-bubble"><div class="ai-content">${renderMarkdown(m.content)}</div></div>
    </div>
  `).join('');

  el.innerHTML = `
    <div class="page-header">
      <h1>AI Study Coach</h1>
      <p>Your personal mentor — ask anything, get personalized guidance</p>
    </div>

    <div class="coach-layout" style="height:calc(100vh - 180px);">
      <!-- Context Sidebar -->
      <div class="coach-sidebar">
        <div class="coach-sidebar-header">
          <div class="coach-sidebar-title">Study Context</div>
        </div>
        <div style="padding:12px 16px;border-bottom:1px solid var(--border-subtle);">
          <div class="context-item ${!chatContext ? 'active' : ''}" onclick="setChatContext(null)">
            <span>General Chat</span>
          </div>
        </div>
        <div class="context-selector">${contextListHTML}</div>

        <div style="padding:12px 16px;border-top:1px solid var(--border-subtle);">
          <p style="font-size:0.75rem;color:var(--text-muted);margin-bottom:8px;">Quick prompts:</p>
          <div style="display:flex;flex-direction:column;gap:4px;">
            <button class="btn btn-ghost btn-sm" style="justify-content:flex-start;font-size:0.8rem;" onclick="sendQuickPrompt('Help me create a study plan for this week')">Study plan</button>
            <button class="btn btn-ghost btn-sm" style="justify-content:flex-start;font-size:0.8rem;" onclick="sendQuickPrompt('What should I focus on to improve my weakest areas?')">Focus advice</button>
            <button class="btn btn-ghost btn-sm" style="justify-content:flex-start;font-size:0.8rem;" onclick="sendQuickPrompt('I\\'m feeling overwhelmed. Help me break things down.')">I\\'m overwhelmed</button>
            <button class="btn btn-ghost btn-sm" style="justify-content:flex-start;font-size:0.8rem;" onclick="sendQuickPrompt('Motivate me! I don\\'t feel like studying.')">Motivate me</button>
          </div>
        </div>

        <div style="padding:8px 12px;">
          <button class="btn btn-ghost btn-sm w-full" onclick="clearChat()">Clear chat</button>
        </div>
      </div>

      <!-- Chat Main -->
      <div class="coach-main">
        <div class="coach-header">
          <div class="coach-avatar">AI</div>
          <div>
            <div class="coach-name">Lumina AI Coach</div>
            <div class="coach-status">Online</div>
          </div>
          ${chatContext ? `<div style="margin-left:auto;"><span class="badge badge-brand">${escapeHtml(truncate(chatContext.title, 25))}</span></div>` : ''}
        </div>

        <div class="chat-messages" id="chat-messages">
          ${initialMessages}
          ${savedMessages}
        </div>

        <div class="chat-input-area">
          <textarea class="chat-input" id="chat-input" placeholder="Ask me anything... (Shift+Enter for new line)" rows="1" onkeydown="handleChatKeydown(event)"></textarea>
          <button class="chat-send-btn" id="chat-send-btn" onclick="sendChatMessage()">↑</button>
        </div>
      </div>
    </div>
  `;

  // Scroll chat to bottom
  setTimeout(() => {
    const msgs = document.getElementById('chat-messages');
    if (msgs) msgs.scrollTop = msgs.scrollHeight;
  }, 100);
}

function setChatContext(materialId) {
  if (materialId) {
    chatContext = LuminaState.materials.find(m => m.id === materialId) || null;
  } else {
    chatContext = null;
  }
  renderAICoach();
}

function handleChatKeydown(e) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendChatMessage();
  }
}

async function sendChatMessage() {
  if (isAISending) return;
  const input = document.getElementById('chat-input');
  const message = input.value.trim();
  if (!message) return;

  input.value = '';
  isAISending = true;

  const user = LuminaState.user;
  const messagesEl = document.getElementById('chat-messages');

  // Add user message to DOM
  const userMsgEl = document.createElement('div');
  userMsgEl.className = 'chat-message user';
  userMsgEl.innerHTML = `
    <div class="chat-avatar user">${user?.name?.[0] || 'U'}</div>
    <div class="chat-bubble">${escapeHtml(message)}</div>
  `;
  messagesEl.appendChild(userMsgEl);
  messagesEl.scrollTop = messagesEl.scrollHeight;

  // Save to history
  LuminaState.chatMessages.push({ role: 'user', content: message });

  // Build messages for API (include context if selected)
  let contextPrefix = '';
  if (chatContext) {
    contextPrefix = `[The student is asking about material titled "${chatContext.title}". Relevant content:\n---\n${chatContext.content.slice(0, 3000)}\n---\n]\n\n`;
  }

  const apiMessages = LuminaState.chatMessages.slice(-10).map((m, i) => ({
    role: i === LuminaState.chatMessages.length - 1 && m.role === 'user'
      ? 'user'
      : m.role === 'user' ? 'user' : 'model',
    content: i === LuminaState.chatMessages.length - 1 && m.role === 'user'
      ? contextPrefix + m.content
      : m.content
  }));

  // Add AI message placeholder
  const aiMsgEl = document.createElement('div');
  aiMsgEl.className = 'chat-message ai';
  aiMsgEl.innerHTML = `
    <div class="chat-avatar ai">AI</div>
    <div class="chat-bubble" id="ai-response-bubble"></div>
  `;
  messagesEl.appendChild(aiMsgEl);
  messagesEl.scrollTop = messagesEl.scrollHeight;

  const bubbleEl = document.getElementById('ai-response-bubble');
  const responseText = await GeminiAI.chat(apiMessages, bubbleEl);

  if (responseText) {
    LuminaState.chatMessages.push({ role: 'model', content: responseText });
    LuminaState.save();
  }

  messagesEl.scrollTop = messagesEl.scrollHeight;
  isAISending = false;
}

function sendQuickPrompt(prompt) {
  const input = document.getElementById('chat-input');
  if (input) {
    input.value = prompt;
    sendChatMessage();
  }
}

function clearChat() {
  LuminaState.chatMessages = [];
  LuminaState.save();
  renderAICoach();
}
