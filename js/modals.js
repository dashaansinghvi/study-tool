/* ======================================================
   LUMINA — MODAL MANAGEMENT
   js/modals.js
====================================================== */

function openModal(id) {
  const modal = document.getElementById(id);
  if (modal) modal.classList.remove('hidden');
}

function closeModal(id) {
  const modal = document.getElementById(id);
  if (modal) modal.classList.add('hidden');
}

// Close modal on overlay click
document.addEventListener('click', function(e) {
  if (e.target.classList.contains('modal-overlay')) {
    e.target.classList.add('hidden');
  }
});

// ── Explain Modal ──
let currentExplainConcept = '';
let currentExplainMaterial = '';
let currentExplainTab = 'beginner';

function openExplainModal(concept, materialContent = '') {
  currentExplainConcept = concept;
  currentExplainMaterial = materialContent;
  currentExplainTab = 'beginner';

  document.getElementById('explain-modal-title').textContent = `Understanding: ${concept}`;

  // Reset tabs
  document.querySelectorAll('.explain-tab').forEach(t => t.classList.remove('active'));
  document.querySelector('.explain-tab').classList.add('active');

  openModal('explain-modal');
  loadExplainTab('beginner');
}

async function loadExplainTab(style) {
  currentExplainTab = style;
  const outputEl = document.getElementById('explain-output');
  outputEl.innerHTML = `<div class="ai-loading"><div class="ai-spinner"></div><span>Lumina is crafting your ${style} explanation...</span></div>`;

  const prompt = GeminiAI.buildExplainPrompt(currentExplainConcept, style, currentExplainMaterial);
  await GeminiAI.streamToElement(prompt, outputEl);
}

function switchExplainTab(style, el) {
  document.querySelectorAll('.explain-tab').forEach(t => t.classList.remove('active'));
  el.classList.add('active');
  loadExplainTab(style);
}

function copyExplanation() {
  const text = document.getElementById('explain-output').innerText;
  navigator.clipboard.writeText(text).then(() => {
    showToast('Copied to clipboard!', 'success');
  }).catch(() => {
    showToast('Could not copy — try selecting the text manually', 'warning');
  });
}

function saveToNotes() {
  const text = document.getElementById('explain-output').innerText;
  LuminaState.addMaterial({
    title: `Notes: ${currentExplainConcept}`,
    content: text,
    subject: 'AI Notes',
    type: 'note',
  });
  showToast('Saved to Study Hub!', 'success');
}

function generateQuizFromConcept() {
  closeModal('explain-modal');
  // Pre-populate quiz with this concept
  navigate('quiz');
  setTimeout(() => {
    const topicInput = document.getElementById('quiz-topic-input');
    if (topicInput) topicInput.value = currentExplainConcept;
  }, 100);
}

// ── Upload Modal ──
let uploadedFileContent = '';
let uploadedFileName = '';

function openUploadModal() {
  uploadedFileContent = '';
  uploadedFileName = '';
  document.getElementById('material-title').value = '';
  document.getElementById('material-content').value = '';
  document.getElementById('material-subject').value = '';
  document.getElementById('pdf-preview').classList.add('hidden');
  document.getElementById('pdf-preview').innerHTML = '';
  // Reset tabs
  switchUploadTab('text', document.getElementById('utab-text'));
  openModal('upload-modal');
}

function switchUploadTab(tab, el) {
  document.querySelectorAll('.upload-tab').forEach(t => t.classList.remove('active'));
  el.classList.add('active');
  document.getElementById('upload-text-area').classList.toggle('active', tab === 'text');
  document.getElementById('upload-text-area').classList.toggle('hidden', tab !== 'text');
  document.getElementById('upload-pdf-area').classList.toggle('active', tab === 'pdf');
  document.getElementById('upload-pdf-area').classList.toggle('hidden', tab !== 'pdf');
}

function handleFileUpload(event) {
  const file = event.target.files[0];
  if (!file) return;

  uploadedFileName = file.name;
  const preview = document.getElementById('pdf-preview');

  if (file.type === 'text/plain' || file.name.endsWith('.txt')) {
    const reader = new FileReader();
    reader.onload = (e) => {
      uploadedFileContent = e.target.result;
      preview.classList.remove('hidden');
      preview.innerHTML = `<strong>${escapeHtml(file.name)}</strong><br><br>${escapeHtml(uploadedFileContent.slice(0, 500))}${uploadedFileContent.length > 500 ? '...' : ''}`;
    };
    reader.readAsText(file);
  } else if (file.type === 'application/pdf') {
    // For PDF, we read it as text using a basic approach
    // Note: Real PDF parsing requires a library like pdf.js
    preview.classList.remove('hidden');
    preview.innerHTML = `<strong>${escapeHtml(file.name)}</strong><br><br><em style="color:var(--text-muted)">PDF uploaded. The file title has been set. Add your notes or paste key content from the PDF in the text tab for AI analysis.</em>`;
    uploadedFileContent = `[PDF: ${file.name}]`;
    // Auto-fill title
    document.getElementById('material-title').value = file.name.replace('.pdf', '').replace(/_/g, ' ');
  }
}

function saveMaterial() {
  const tab = document.querySelector('.upload-tab.active');
  const isText = tab?.id === 'utab-text';

  let title, content, subject;

  if (isText) {
    title = document.getElementById('material-title').value.trim();
    content = document.getElementById('material-content').value.trim();
    subject = document.getElementById('material-subject').value.trim();

    if (!title) { showToast('Please add a title', 'warning'); return; }
    if (!content) { showToast('Please add some content', 'warning'); return; }
  } else {
    title = document.getElementById('material-title').value.trim() || uploadedFileName || 'Uploaded Material';
    content = uploadedFileContent || document.getElementById('material-content').value.trim();
    subject = document.getElementById('material-subject').value.trim();
    if (!content) { showToast('Please upload a file or add content', 'warning'); return; }
  }

  LuminaState.addMaterial({ title, content, subject });
  showToast(`"${title}" saved to Study Hub!`, 'success');
  closeModal('upload-modal');

  // Re-render if on study hub
  if (LuminaState.currentPage === 'study-hub') renderStudyHub();
  if (LuminaState.currentPage === 'dashboard') renderDashboard();
}

// ── Wellbeing Check-In Modal ──
function updateSliderDisplay(el, targetId) {
  document.getElementById(targetId).textContent = el.value;
}

function saveCheckin() {
  const energy = parseInt(document.getElementById('slider-energy').value);
  const stress = parseInt(document.getElementById('slider-stress').value);
  const motivation = parseInt(document.getElementById('slider-motivation').value);
  const note = document.getElementById('checkin-note').value.trim();

  // Check for distress keywords
  const distressKeywords = ['suicidal', 'kill myself', 'end it all', 'want to die', 'hopeless', 'worthless'];
  if (distressKeywords.some(k => note.toLowerCase().includes(k))) {
    closeModal('checkin-modal');
    showCrisisSupport();
    return;
  }

  const log = {
    id: generateId(),
    date: new Date().toISOString(),
    energy,
    stress,
    motivation,
    note,
    studyMinutes: 0,
  };

  LuminaState.wellbeingLogs.push(log);
  LuminaState.save();

  closeModal('checkin-modal');
  showToast('Check-in saved. Have a great study session!', 'success');

  if (LuminaState.currentPage === 'dashboard') renderDashboard();
  if (LuminaState.currentPage === 'wellbeing') renderWellbeing();

  // Check burnout risk
  const risk = LuminaState.getBurnoutRisk();
  if (risk > 70) {
    setTimeout(() => {
      showToast('Your recent logs suggest high stress. Remember to take breaks and be kind to yourself.', 'warning', 6000);
    }, 1500);
  }
}

function showCrisisSupport() {
  const container = document.getElementById('toast-container');
  const el = document.createElement('div');
  el.className = 'toast warning';
  el.style.maxWidth = '400px';
  el.style.padding = '16px';
  el.innerHTML = `
    <div>
      <strong style="display:block;margin-bottom:8px;">You Matter</strong>
      <p style="font-size:0.82rem;color:var(--text-secondary);margin-bottom:8px;">It sounds like you might be going through something difficult. Lumina is a study tool, not a substitute for professional support — please reach out:</p>
      <p style="font-size:0.82rem;"><strong>iCall (India):</strong> 9152987821</p>
      <p style="font-size:0.82rem;"><strong>Crisis Text Line:</strong> Text HOME to 741741</p>
      <p style="font-size:0.82rem;"><a href="https://www.iasp.info/resources/Crisis_Centres/" target="_blank" style="color:var(--brand-primary)">Find a crisis centre near you →</a></p>
    </div>`;
  container.appendChild(el);
}

// ── Panic Triage Modal ──
function activatePanicMode() {
  // Set default exam date to 24h from now
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const iso = tomorrow.toISOString().slice(0, 16);
  document.getElementById('panic-exam-date').value = iso;
  openModal('panic-triage-modal');
}

async function generatePanicPlan() {
  const subject = document.getElementById('panic-subject').value.trim();
  const examDate = document.getElementById('panic-exam-date').value;
  const hours = document.getElementById('panic-hours').value;
  const topics = document.getElementById('panic-topics').value.trim();
  const material = document.getElementById('panic-material').value.trim();
  const confidence = getSelectedChip('confidence') || 'Not at all';

  if (!subject) { showToast('Please enter the subject', 'warning'); return; }
  if (!examDate) { showToast('Please enter the exam date', 'warning'); return; }
  if (!hours) { showToast('Please enter available study hours', 'warning'); return; }
  if (!topics) { showToast('Please list the topics to cover', 'warning'); return; }

  // Show loading state
  const btn = document.querySelector('#panic-triage-modal .btn-panic');
  btn.innerHTML = '<div class="ai-spinner" style="width:18px;height:18px;border-width:2px"></div> <span>Creating your plan...</span>';
  btn.disabled = true;

  const plan = await GeminiAI.generatePanicPlan(subject, topics, hours, confidence, material);

  btn.innerHTML = '<span>Generate My Emergency Plan</span>';
  btn.disabled = false;

  if (!plan) {
    showToast('Could not generate plan. Check your API key in Settings.', 'error');
    return;
  }

  // Save panic data
  LuminaState.panicData = {
    subject,
    examDate,
    hours: parseInt(hours),
    topics,
    confidence,
    plan,
    startedAt: new Date().toISOString(),
    completedTopics: [],
  };
  LuminaState.save();

  closeModal('panic-triage-modal');
  navigate('panic');
}
