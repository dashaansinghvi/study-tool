/* ======================================================
   LUMINA — PANIC MODE PAGE
   js/pages/panic.js
====================================================== */

function renderPanicPage() {
  const el = document.getElementById('page-panic');
  const data = LuminaState.panicData;

  if (!data || !data.plan) {
    el.innerHTML = `
      <div class="page-header">
        <h1>Panic Mode</h1>
      </div>
      <div class="empty-state" style="padding:80px 20px;">
        <h3>No active emergency plan</h3>
        <p>Activate Panic Mode to get an AI-powered emergency study plan</p>
        <button class="btn btn-panic btn-lg" onclick="activatePanicMode()" style="margin-top:20px;">Activate Panic Mode</button>
      </div>
    `;
    return;
  }

  const { subject, examDate, hours, plan, startedAt, completedTopics = [] } = data;
  const examTime = new Date(examDate);
  const now = new Date();
  const msLeft = examTime - now;
  const hoursLeft = Math.max(0, Math.floor(msLeft / (1000 * 60 * 60)));
  const minutesLeft = Math.max(0, Math.floor((msLeft % (1000 * 60 * 60)) / (1000 * 60)));
  const isExamPast = msLeft < 0;

  const allTopics = [
    ...(plan.mustKnow || []).map(t => ({ ...t, priority: 'must' })),
    ...(plan.important || []).map(t => ({ ...t, priority: 'important' })),
    ...(plan.ifTimeAllows || []).map(t => ({ ...t, priority: 'optional' })),
  ];

  const totalTopics = allTopics.length;
  const completedCount = completedTopics.length;
  const progressPct = totalTopics ? Math.round(completedCount / totalTopics * 100) : 0;

  function renderTopicSection(topics, priority, label, colorClass) {
    if (!topics || !topics.length) return '';
    return `
      <div class="priority-section">
        <div class="priority-section-header ${colorClass}">
          ${label}
        </div>
        ${topics.map(t => {
          const topicKey = `${priority}:${t.topic}`;
          const done = completedTopics.includes(topicKey);
          return `
            <div class="topic-item ${done ? 'done' : ''}" onclick="toggleTopicComplete('${topicKey}')">
              <div class="topic-checkbox">${done ? '✓' : ''}</div>
              <div>
                <div class="topic-name">${escapeHtml(t.topic)}</div>
                <div class="topic-time" style="font-size:0.75rem;color:var(--text-muted);">${t.reason || ''}</div>
              </div>
              <span class="topic-time">${t.estimatedMinutes || 30}m</span>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  const scheduleHTML = (plan.schedule || []).map(block => `
    <div class="schedule-block">
      <span class="schedule-time">${escapeHtml(block.time || '')}</span>
      <div class="schedule-type-dot ${block.type || 'study'}"></div>
      <span class="schedule-activity">${escapeHtml(block.activity || '')}</span>
      <span class="schedule-duration">${escapeHtml(block.duration || '')}</span>
    </div>
  `).join('');

  const examPredictionsHTML = (plan.examPredictions || []).map(p =>
    `<div style="display:flex;align-items:flex-start;gap:8px;padding:8px 0;border-bottom:1px solid var(--border-subtle);">
      <span style="font-size:0.85rem;color:var(--text-secondary);">${escapeHtml(p)}</span>
    </div>`
  ).join('');

  el.className = 'page active panic-page';

  el.innerHTML = `
    <div class="panic-header">
      <div class="countdown-display">
        ${isExamPast ? `
          <div class="countdown-time" style="color:var(--brand-accent)">Done!</div>
          <div class="countdown-label">Exam Passed</div>
        ` : `
          <div class="countdown-time">${String(hoursLeft).padStart(2, '0')}:${String(minutesLeft).padStart(2, '0')}</div>
          <div class="countdown-label">Hours Remaining</div>
        `}
      </div>

      <div class="panic-info">
        <div class="panic-subject">${escapeHtml(subject)}</div>
        <div class="panic-meta">
          <span>${examTime.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' })} at ${examTime.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span>
          <span>${hours}h available</span>
          <span>${completedCount}/${totalTopics} topics done</span>
        </div>
        <div style="margin-top:12px;">
          <div class="progress-bar"><div class="progress-fill" style="width:${progressPct}%"></div></div>
          <div style="font-size:0.75rem;color:var(--text-muted);margin-top:4px;">${progressPct}% complete</div>
        </div>
        ${plan.encouragement ? `<div style="margin-top:12px;font-size:0.85rem;color:var(--brand-accent);font-style:italic;">"${escapeHtml(plan.encouragement)}"</div>` : ''}
      </div>

      <div style="display:flex;flex-direction:column;gap:8px;">
        <button class="btn btn-ghost btn-sm" onclick="navigate('quiz');setTimeout(()=>{const t=document.getElementById('quiz-topic-input');if(t)t.value='${escapeHtml(subject)}';},150)">Practice Quiz</button>
        <button class="btn btn-ghost btn-sm" onclick="openExplainModal('${escapeHtml(subject)}', '${escapeHtml(data.topics||'')}')">Explain concepts</button>
        <button class="btn btn-ghost btn-sm" style="color:var(--brand-coral);" onclick="exitPanicMode()">✕ Exit Panic Mode</button>
      </div>
    </div>

    <div class="panic-dashboard-grid">
      <div class="panic-main">
        ${renderTopicSection(plan.mustKnow, 'must', 'MUST KNOW — Highest priority', 'must')}
        ${renderTopicSection(plan.important, 'important', 'IMPORTANT — Cover if possible', 'important')}
        ${renderTopicSection(plan.ifTimeAllows, 'optional', 'IF TIME ALLOWS — Bonus', 'optional')}

        ${plan.keyTips && plan.keyTips.length ? `
          <div class="card card-sm">
            <div class="section-title" style="font-size:0.88rem;margin-bottom:12px;">Key Study Tips for ${escapeHtml(subject)}</div>
            ${plan.keyTips.map(tip => `<div style="display:flex;gap:8px;padding:6px 0;font-size:0.85rem;color:var(--text-secondary);border-bottom:1px solid var(--border-subtle);"><span>→</span><span>${escapeHtml(tip)}</span></div>`).join('')}
          </div>
        ` : ''}
      </div>

      <div class="panic-sidebar">
        <!-- Schedule -->
        <div class="panic-schedule">
          <div style="padding:12px 16px;border-bottom:1px solid var(--border-subtle);font-size:0.85rem;font-weight:700;">Study Schedule</div>
          ${scheduleHTML || '<p style="padding:16px;font-size:0.85rem;color:var(--text-muted);">No schedule generated</p>'}
        </div>

        <!-- Exam Predictions -->
        ${plan.examPredictions && plan.examPredictions.length ? `
          <div class="card card-sm">
            <div class="section-title" style="font-size:0.85rem;margin-bottom:8px;">Likely Exam Focus Areas</div>
            <p style="font-size:0.75rem;color:var(--text-muted);margin-bottom:10px;">Based on typical exam patterns — not guaranteed</p>
            ${examPredictionsHTML}
          </div>
        ` : ''}

        <!-- Emergency Quick Notes -->
        <div class="card card-sm">
          <div class="section-title" style="font-size:0.85rem;margin-bottom:8px;">Emergency Notes</div>
          <button class="btn btn-panic btn-sm w-full" onclick="generateEmergencyNotes()">Generate Condensed Notes</button>
          <div id="emergency-notes-output" style="margin-top:12px;font-size:0.85rem;max-height:300px;overflow-y:auto;"></div>
        </div>

        ${isExamPast ? `
          <div class="card card-sm" style="border-color:rgba(52,211,153,0.3);background:rgba(52,211,153,0.05);">
            <div style="font-size:0.9rem;font-weight:700;color:var(--brand-accent);margin-bottom:8px;">You made it through!</div>
            <p style="font-size:0.82rem;color:var(--text-secondary);margin-bottom:12px;">Want to avoid this stress next time? Let Lumina help you plan ahead.</p>
            <button class="btn btn-accent btn-sm w-full" onclick="exitPanicMode(); navigate('goals');">Set up study goals →</button>
          </div>
        ` : ''}
      </div>
    </div>
  `;

  // Live countdown update
  if (!isExamPast) {
    setInterval(() => {
      const nowMs = Date.now();
      const diffMs = examTime - nowMs;
      if (diffMs <= 0) return;
      const h = Math.floor(diffMs / (1000 * 60 * 60));
      const m = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
      const countdownEl = el.querySelector('.countdown-time');
      if (countdownEl) countdownEl.textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    }, 30000);
  }
}

function toggleTopicComplete(topicKey) {
  if (!LuminaState.panicData) return;
  const completed = LuminaState.panicData.completedTopics || [];
  const index = completed.indexOf(topicKey);
  if (index > -1) {
    completed.splice(index, 1);
  } else {
    completed.push(topicKey);
  }
  LuminaState.panicData.completedTopics = completed;
  LuminaState.save();
  renderPanicPage();

  const allCount = [
    ...(LuminaState.panicData.plan.mustKnow || []),
    ...(LuminaState.panicData.plan.important || []),
    ...(LuminaState.panicData.plan.ifTimeAllows || []),
  ].length;

  if (completed.length === allCount) {
    showToast('All topics covered! Go ace that exam!', 'success', 6000);
  }
}

async function generateEmergencyNotes() {
  const data = LuminaState.panicData;
  if (!data) return;

  const outputEl = document.getElementById('emergency-notes-output');
  outputEl.innerHTML = '<div class="ai-loading"><div class="ai-spinner"></div><span>Creating condensed notes...</span></div>';

  const prompt = `Create ultra-condensed emergency revision notes for: "${data.subject}"
Topics: ${data.topics}
${data.plan?.mustKnow?.map(t => t.topic).join(', ') || ''}

Format as:
- Key definitions (2-3 words each if possible)
- Core formulas or rules
- 5 most important facts to remember
- One memory trick for the hardest concept

This is for a student with limited time. Be as concise as possible while covering the most important ground.`;

  await GeminiAI.streamToElement(prompt, outputEl);
}

function exitPanicMode() {
  if (confirm('Exit Panic Mode? Your progress will be saved.')) {
    LuminaState.clearPanic();
    navigate('dashboard');
  }
}
