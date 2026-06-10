/* ======================================================
   LUMINA — STUDY HUB PAGE
   js/pages/study-hub.js
====================================================== */

let studyHubSearchQuery = '';
let selectedMaterialId = null;

function renderStudyHub() {
  const el = document.getElementById('page-study-hub');
  const materials = LuminaState.materials;

  const filtered = materials.filter(m =>
    !studyHubSearchQuery ||
    m.title.toLowerCase().includes(studyHubSearchQuery.toLowerCase()) ||
    (m.subject || '').toLowerCase().includes(studyHubSearchQuery.toLowerCase())
  );

  const materialsHTML = filtered.length ? filtered.map(m => `
    <div class="material-card hover-lift" onclick="openMaterialDetail({id:'${m.id}',title:'${escapeHtml(m.title).replace(/'/g,"\\'")}',subject:'${escapeHtml(m.subject||'')}',content:LuminaState.materials.find(x=>x.id==='${m.id}')?.content||'',createdAt:'${m.createdAt}',wordCount:${m.wordCount||0}})" id="mat-card-${m.id}">
      <div class="material-card-title">${escapeHtml(m.title)}</div>
      <div class="material-card-subject">${escapeHtml(m.subject || 'Study Material')}</div>
      <div class="material-card-footer">
        <span>${m.wordCount || 0} words · ${timeAgo(m.createdAt)}</span>
        <div class="material-card-actions">
          <button class="btn btn-ghost btn-sm" onclick="event.stopPropagation(); deleteMaterial('${m.id}')" title="Delete">Delete</button>
        </div>
      </div>
    </div>
  `).join('') : `
    <div class="empty-state" style="grid-column:1/-1;padding:60px 20px;">
      <h3>${studyHubSearchQuery ? 'No materials match your search' : 'No materials yet'}</h3>
      <p>${studyHubSearchQuery ? 'Try a different search term' : 'Upload your first study material to get started'}</p>
      ${!studyHubSearchQuery ? `<button class="btn btn-primary" onclick="openUploadModal()" style="margin-top:16px;">Add Material</button>` : ''}
    </div>
  `;

  el.innerHTML = `
    <div class="page-header">
      <h1>Study Hub</h1>
      <p>All your study materials, organised and ready for AI-powered learning</p>
    </div>

    <div class="study-hub-toolbar">
      <input class="form-input" id="study-hub-search" type="text" placeholder="Search materials..." value="${escapeHtml(studyHubSearchQuery)}" oninput="filterMaterials(this.value)" />
      <button class="btn btn-primary" onclick="openUploadModal()">Add Material</button>
    </div>

    ${materials.length > 0 ? `
    <div style="display:flex;gap:8px;margin-bottom:20px;flex-wrap:wrap;">
      ${getUniqueSubjects().map(s => `<button class="chip ${studyHubSearchQuery === s ? 'selected' : ''}" onclick="filterMaterials('${escapeHtml(s)}')">${escapeHtml(s)}</button>`).join('')}
      ${studyHubSearchQuery ? `<button class="chip" onclick="filterMaterials('')">Clear</button>` : ''}
    </div>` : ''}

    <div class="materials-grid">${materialsHTML}</div>
  `;
}

function getUniqueSubjects() {
  const subjects = LuminaState.materials.map(m => m.subject).filter(Boolean);
  return [...new Set(subjects)];
}

function getSubjectIcon(subject) {
  return '';
}

function filterMaterials(query) {
  studyHubSearchQuery = query;
  renderStudyHub();
}

function deleteMaterial(id) {
  if (!confirm('Delete this material? This cannot be undone.')) return;
  LuminaState.materials = LuminaState.materials.filter(m => m.id !== id);
  LuminaState.save();
  renderStudyHub();
  showToast('Material deleted', 'info');
}

function openMaterialDetail(material) {
  // If material is an object (from card click)
  let mat = material;
  if (typeof material === 'string') {
    mat = LuminaState.materials.find(m => m.id === material);
  }
  if (!mat) return;
  selectedMaterialId = mat.id;

  const el = document.getElementById('page-study-hub');
  el.innerHTML = `
    <div style="display:flex;align-items:center;gap:12px;margin-bottom:24px;">
      <button class="btn btn-ghost btn-sm" onclick="renderStudyHub()">← Back to Study Hub</button>
      <span style="color:var(--text-muted);">/</span>
      <span style="font-size:0.9rem;color:var(--text-secondary);">${escapeHtml(mat.title)}</span>
    </div>

    <div style="display:grid;grid-template-columns:1fr 360px;gap:24px;">
      <!-- Material Content -->
      <div>
        <div class="card" style="margin-bottom:20px;">
          <div style="display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:16px;">
            <div>
              <h1 style="font-size:1.4rem;font-weight:700;margin-bottom:4px;">${escapeHtml(mat.title)}</h1>
              <div style="display:flex;gap:8px;align-items:center;">
                <span class="badge badge-brand">${escapeHtml(mat.subject || 'Study Material')}</span>
                <span style="font-size:0.78rem;color:var(--text-muted);">${mat.wordCount || 0} words · ${formatDate(mat.createdAt)}</span>
              </div>
            </div>
            <div style="display:flex;gap:8px;">
              <button class="btn btn-secondary btn-sm" onclick="generateFlashcardsFromMaterial('${mat.id}')">Flashcards</button>
              <button class="btn btn-secondary btn-sm" onclick="quizFromMaterial('${mat.id}')">Quiz Me</button>
            </div>
          </div>
          <div style="background:var(--bg-input);border:1px solid var(--border-subtle);border-radius:var(--radius-md);padding:20px;font-family:var(--font-serif);font-size:0.95rem;line-height:1.8;color:var(--text-secondary);max-height:500px;overflow-y:auto;white-space:pre-wrap;">${escapeHtml(mat.content)}</div>
        </div>

        <!-- Flashcard section -->
        <div id="material-flashcards" class="hidden">
          <div class="card">
            <div class="section-header">
              <div class="section-title">Flashcards</div>
              <button class="btn btn-ghost btn-sm" onclick="document.getElementById('material-flashcards').classList.add('hidden')">Close</button>
            </div>
            <div id="flashcard-container"></div>
          </div>
        </div>
      </div>

      <!-- AI Sidebar -->
      <div style="display:flex;flex-direction:column;gap:16px;">
        <div class="card card-sm">
          <div class="section-title" style="font-size:0.85rem;margin-bottom:12px;">Ask Lumina</div>
          <p style="font-size:0.82rem;color:var(--text-muted);margin-bottom:12px;">Highlight a concept from your notes to get an AI explanation, or ask about anything from this material.</p>
          <input class="form-input" id="material-concept-input" type="text" placeholder="Type a concept to explain..." style="margin-bottom:8px;" />
          <button class="btn btn-primary btn-sm w-full" onclick="explainFromMaterial('${mat.id}')">Explain This</button>
        </div>

        <div class="card card-sm">
          <div class="section-title" style="font-size:0.85rem;margin-bottom:12px;">Quick AI Summary</div>
          <div id="material-summary" style="font-size:0.85rem;color:var(--text-secondary);min-height:60px;">
            <button class="btn btn-ghost btn-sm w-full" onclick="generateSummary('${mat.id}')">Generate Summary</button>
          </div>
        </div>

        <div class="card card-sm">
          <div class="section-title" style="font-size:0.85rem;margin-bottom:12px;">Key Topics</div>
          <div id="key-topics-list">
            <button class="btn btn-ghost btn-sm w-full" onclick="extractKeyTopics('${mat.id}')">Extract Key Topics</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

async function explainFromMaterial(matId) {
  const mat = LuminaState.materials.find(m => m.id === matId);
  const concept = document.getElementById('material-concept-input')?.value?.trim();
  if (!concept) { showToast('Enter a concept to explain', 'warning'); return; }
  openExplainModal(concept, mat?.content || '');
}

async function generateSummary(matId) {
  const mat = LuminaState.materials.find(m => m.id === matId);
  if (!mat) return;
  const el = document.getElementById('material-summary');
  el.innerHTML = '<div class="ai-loading"><div class="ai-spinner"></div><span>Summarising...</span></div>';
  const prompt = `Create a concise summary (5-8 bullet points) of the key points from this material. Be clear and exam-ready:\n\n${mat.content.slice(0, 5000)}`;
  await GeminiAI.streamToElement(prompt, el);
}

async function extractKeyTopics(matId) {
  const mat = LuminaState.materials.find(m => m.id === matId);
  if (!mat) return;
  const el = document.getElementById('key-topics-list');
  el.innerHTML = '<div class="ai-loading"><div class="ai-spinner"></div><span>Extracting...</span></div>';
  const prompt = `Extract the 6-10 most important topics/concepts from this material. Format as a simple list with a one-line description for each:\n\n${mat.content.slice(0, 5000)}`;
  await GeminiAI.streamToElement(prompt, el);
}

async function generateFlashcardsFromMaterial(matId) {
  const mat = LuminaState.materials.find(m => m.id === matId);
  if (!mat) return;

  const container = document.getElementById('material-flashcards');
  const fcContainer = document.getElementById('flashcard-container');
  container.classList.remove('hidden');
  fcContainer.innerHTML = '<div class="ai-loading"><div class="ai-spinner"></div><span>Generating flashcards...</span></div>';

  const cards = await GeminiAI.generateFlashcards(mat.content, mat.title);
  if (!cards.length) {
    fcContainer.innerHTML = '<p style="color:var(--text-muted);font-size:0.85rem;">Could not generate flashcards. Check your API key.</p>';
    return;
  }

  renderFlashcards(cards, fcContainer);
}

function renderFlashcards(cards, container) {
  let currentIndex = 0;
  let isFlipped = false;

  function render() {
    const card = cards[currentIndex];
    container.innerHTML = `
      <div style="text-align:center;margin-bottom:12px;font-size:0.8rem;color:var(--text-muted);">${currentIndex + 1} / ${cards.length}</div>
      <div class="flashcard-scene" onclick="flipFlashcard()">
        <div class="flashcard" id="fc-card" ${isFlipped ? 'style="transform:rotateY(180deg)"' : ''}>
          <div class="flashcard-face flashcard-front">
            <div class="flashcard-label">QUESTION</div>
            <div class="flashcard-text">${escapeHtml(card.front)}</div>
            <div style="margin-top:16px;font-size:0.75rem;color:var(--text-muted);">Click to reveal answer</div>
          </div>
          <div class="flashcard-face flashcard-back">
            <div class="flashcard-label">ANSWER</div>
            <div class="flashcard-text">${escapeHtml(card.back)}</div>
          </div>
        </div>
      </div>
      <div style="display:flex;justify-content:center;gap:12px;margin-top:20px;">
        <button class="btn btn-ghost btn-sm" onclick="prevFlashcard()" ${currentIndex === 0 ? 'disabled' : ''}>← Prev</button>
        <button class="btn btn-ghost btn-sm" onclick="flipFlashcard()">Flip</button>
        <button class="btn btn-ghost btn-sm" onclick="nextFlashcard()" ${currentIndex === cards.length - 1 ? 'disabled' : ''}>Next →</button>
      </div>
    `;
  }

  window.flipFlashcard = () => {
    isFlipped = !isFlipped;
    const cardEl = document.getElementById('fc-card');
    if (cardEl) cardEl.classList.toggle('flipped', isFlipped);
  };

  window.nextFlashcard = () => {
    if (currentIndex < cards.length - 1) {
      currentIndex++;
      isFlipped = false;
      render();
    }
  };

  window.prevFlashcard = () => {
    if (currentIndex > 0) {
      currentIndex--;
      isFlipped = false;
      render();
    }
  };

  render();
}

function quizFromMaterial(matId) {
  const mat = LuminaState.materials.find(m => m.id === matId);
  if (!mat) return;
  navigate('quiz');
  setTimeout(() => {
    const topicInput = document.getElementById('quiz-topic-input');
    const materialSelect = document.getElementById('quiz-material-select');
    if (topicInput) topicInput.value = mat.title;
    if (materialSelect) materialSelect.value = matId;
  }, 150);
}
