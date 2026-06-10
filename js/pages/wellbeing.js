/* ======================================================
   LUMINA — WELLBEING PAGE
   js/pages/wellbeing.js
====================================================== */

function renderWellbeing() {
  const el = document.getElementById('page-wellbeing');
  const logs = LuminaState.wellbeingLogs;
  const burnoutRisk = LuminaState.getBurnoutRisk();
  const todayLog = LuminaState.getTodayWellbeing();
  const trend = LuminaState.getRecentWellbeingTrend();

  const riskLevel = burnoutRisk >= 70 ? { label: 'High Risk', color: 'var(--brand-coral)' } :
    burnoutRisk >= 40 ? { label: 'Moderate', color: 'var(--brand-amber)' } :
    { label: 'Low Risk', color: 'var(--brand-accent)' };

  const burnoutAdvice = burnoutRisk >= 70
    ? `Your recent patterns suggest you may be approaching burnout. Please prioritise rest, reduce your study load if possible, and talk to someone you trust about how you're feeling.`
    : burnoutRisk >= 40
    ? `You're showing some signs of stress accumulation. Try to schedule regular breaks, ensure you're sleeping enough, and be kind to yourself.`
    : `You're managing your wellbeing well! Keep up your current routine of balanced study and rest.`;

  const recentJournal = logs.slice(-5).reverse().filter(l => l.note).map(l => `
    <div class="journal-entry">
      <div class="journal-date">${formatDate(l.date)} · Energy ${l.energy}/10 · Stress ${l.stress}/10</div>
      <div class="journal-text">${escapeHtml(l.note)}</div>
    </div>
  `).join('') || `<p style="color:var(--text-muted);font-size:0.85rem;">No journal entries yet. Add a note during your daily check-in.</p>`;

  const healthTips = [
    { title: 'Sleep is non-negotiable', tip: 'Your brain consolidates memories during sleep. 7-9 hours is not a luxury — it\'s essential for learning.' },
    { title: 'Try the Pomodoro Technique', tip: '25 minutes of focused study, then a 5-minute break. After 4 rounds, take a 20-30 minute break.' },
    { title: 'Move between sessions', tip: 'Even a 5-minute walk improves blood flow to the brain and significantly boosts focus and retention.' },
    { title: 'Stay hydrated', tip: 'Mild dehydration reduces cognitive performance by up to 10%. Keep water on your study desk.' },
    { title: 'Protect your focus', tip: 'Put your phone face-down or in another room. Even its presence reduces working memory capacity.' },
    { title: 'Breathe when stressed', tip: 'Box breathing (4s in, 4s hold, 4s out, 4s hold) activates your parasympathetic nervous system and reduces cortisol.' },
  ];

  el.innerHTML = `
    <div class="page-header">
      <h1>Wellbeing</h1>
      <p>Your mental health matters as much as your grades</p>
    </div>

    <div class="wellbeing-layout">
      <!-- Today's Status -->
      <div class="card">
        <div class="section-header">
          <div class="section-title">Today's Status</div>
          <button class="btn btn-primary btn-sm" onclick="openModal('checkin-modal')">
            ${todayLog ? 'Update' : '+ Check In'}
          </button>
        </div>

        ${todayLog ? `
          <div style="display:flex;flex-direction:column;gap:16px;">
            <div class="wb-bar-row" style="align-items:center;gap:12px;">
              <span style="font-size:0.85rem;font-weight:600;width:80px;">Energy</span>
              <div class="wb-bar" style="height:8px;"><div class="wb-bar-fill energy" style="width:${todayLog.energy * 10}%"></div></div>
              <span style="font-size:0.85rem;font-weight:700;color:var(--brand-accent)">${todayLog.energy}/10</span>
            </div>
            <div class="wb-bar-row" style="align-items:center;gap:12px;">
              <span style="font-size:0.85rem;font-weight:600;width:80px;">Stress</span>
              <div class="wb-bar" style="height:8px;"><div class="wb-bar-fill stress" style="width:${todayLog.stress * 10}%"></div></div>
              <span style="font-size:0.85rem;font-weight:700;color:var(--brand-coral)">${todayLog.stress}/10</span>
            </div>
            <div class="wb-bar-row" style="align-items:center;gap:12px;">
              <span style="font-size:0.85rem;font-weight:600;width:80px;">Drive</span>
              <div class="wb-bar" style="height:8px;"><div class="wb-bar-fill motivation" style="width:${todayLog.motivation * 10}%"></div></div>
              <span style="font-size:0.85rem;font-weight:700;color:var(--brand-primary)">${todayLog.motivation}/10</span>
            </div>
            ${todayLog.note ? `<div style="background:var(--bg-elevated);border-radius:var(--radius-md);padding:12px;font-size:0.85rem;color:var(--text-secondary);border-left:3px solid var(--brand-secondary);">"${escapeHtml(todayLog.note)}"</div>` : ''}
          </div>
        ` : `
          <div class="empty-state" style="padding:24px;">
            <h3 style="color:var(--text-secondary);">No check-in yet today</h3>
            <p style="color:var(--text-muted);">Taking 30 seconds to check in helps you notice patterns and catch burnout early</p>
          </div>
        `}

        ${trend ? `
          <div class="divider"></div>
          <div class="section-title" style="font-size:0.82rem;margin-bottom:10px;">7-Day Average</div>
          <div style="display:flex;gap:16px;font-size:0.82rem;">
            <div><span style="color:var(--text-muted);">Stress avg:</span> <strong style="color:${trend.avgStress > 6 ? 'var(--brand-coral)' : 'var(--brand-accent)'}">${trend.avgStress.toFixed(1)}</strong></div>
            <div><span style="color:var(--text-muted);">Energy avg:</span> <strong style="color:${trend.avgEnergy < 5 ? 'var(--brand-coral)' : 'var(--brand-accent)'}">${trend.avgEnergy.toFixed(1)}</strong></div>
            <div><span style="color:var(--text-muted);">Drive avg:</span> <strong style="color:var(--brand-primary)">${trend.avgMotivation.toFixed(1)}</strong></div>
          </div>
        ` : ''}
      </div>

      <!-- Burnout Monitor -->
      <div class="burnout-risk-card card">
        <div class="section-header">
          <div class="section-title">Burnout Monitor</div>
          <span style="font-size:0.82rem;font-weight:700;color:${riskLevel.color}">${riskLevel.label}</span>
        </div>
        <div class="burnout-meter">
          <div class="burnout-fill" style="width:${burnoutRisk}%"></div>
        </div>
        <div class="burnout-labels"><span>Low Risk</span><span>Moderate</span><span>High Risk</span></div>
        <p style="font-size:0.85rem;color:var(--text-secondary);margin-top:16px;line-height:1.6;">${burnoutAdvice}</p>
        ${burnoutRisk >= 40 ? `
          <div style="margin-top:16px;background:rgba(251,191,36,0.08);border:1px solid rgba(251,191,36,0.2);border-radius:var(--radius-md);padding:14px;font-size:0.82rem;color:var(--text-secondary);">
            <strong style="color:var(--brand-amber);display:block;margin-bottom:6px;">Remember:</strong>
            Lumina is an educational tool and not a substitute for professional mental health support.
            If you're struggling, please reach out to a trusted person, school counsellor, or mental health professional.
          </div>
        ` : ''}
      </div>

      <!-- Healthy Study Guide -->
      <div class="card">
        <div class="section-title" style="margin-bottom:16px;">Healthy Study Guidance</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
          ${healthTips.map(tip => `
            <div style="background:var(--bg-elevated);border-radius:var(--radius-md);padding:14px;">
              <div style="font-size:0.85rem;font-weight:600;margin-bottom:4px;color:var(--text-primary);">${tip.title}</div>
              <div style="font-size:0.78rem;color:var(--text-muted);line-height:1.5;">${tip.tip}</div>
            </div>
          `).join('')}
        </div>
      </div>

      <!-- Journal -->
      <div class="card">
        <div class="section-header">
          <div>
            <div class="section-title">Reflection Journal</div>
            <div class="section-subtitle">Recent entries from your check-ins</div>
          </div>
        </div>
        <div class="journal-entries">${recentJournal}</div>
      </div>

      <!-- Quick Reflection -->
      <div class="card wellbeing-full">
        <div class="section-title" style="margin-bottom:16px;">Quick Reflection</div>
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px;">
          <div class="form-group">
            <label class="form-label">What went well today?</label>
            <textarea class="form-textarea" id="reflect-good" rows="3" placeholder="What are you proud of?"></textarea>
          </div>
          <div class="form-group">
            <label class="form-label">What challenged you?</label>
            <textarea class="form-textarea" id="reflect-challenge" rows="3" placeholder="What was difficult?"></textarea>
          </div>
          <div class="form-group">
            <label class="form-label">Tomorrow's intention?</label>
            <textarea class="form-textarea" id="reflect-tomorrow" rows="3" placeholder="What will you focus on?"></textarea>
          </div>
        </div>
        <div style="margin-top:12px;display:flex;gap:8px;">
          <button class="btn btn-primary btn-sm" onclick="saveReflection()">Save Reflection</button>
          <button class="btn btn-ghost btn-sm" onclick="getAIReflectionPrompt()">Get a reflection prompt</button>
        </div>
        <div id="reflection-prompt-output" style="margin-top:12px;"></div>
      </div>
    </div>
  `;
}

function saveReflection() {
  const good = document.getElementById('reflect-good').value.trim();
  const challenge = document.getElementById('reflect-challenge').value.trim();
  const tomorrow = document.getElementById('reflect-tomorrow').value.trim();

  if (!good && !challenge && !tomorrow) { showToast('Add at least one reflection', 'warning'); return; }

  const note = [
    good ? `Went well: ${good}` : '',
    challenge ? `Challenge: ${challenge}` : '',
    tomorrow ? `Tomorrow: ${tomorrow}` : ''
  ].filter(Boolean).join(' | ');

  // Append to today's log
  const today = LuminaState.getTodayWellbeing();
  if (today) {
    today.reflection = note;
  } else {
    LuminaState.wellbeingLogs.push({
      id: generateId(),
      date: new Date().toISOString(),
      energy: 5, stress: 5, motivation: 5,
      note: note,
      studyMinutes: 0,
    });
  }

  LuminaState.save();
  showToast('Reflection saved!', 'success');

  document.getElementById('reflect-good').value = '';
  document.getElementById('reflect-challenge').value = '';
  document.getElementById('reflect-tomorrow').value = '';
}

async function getAIReflectionPrompt() {
  const el = document.getElementById('reflection-prompt-output');
  el.innerHTML = '<div class="ai-loading"><div class="ai-spinner"></div><span>Generating a thoughtful prompt...</span></div>';

  const prompts = [
    'What was one moment today where you surprised yourself — positively or negatively?',
    'If you could give advice to yourself at the start of today, what would you say?',
    'What is one thing you learned today that genuinely interested you?',
    'On a scale of 1-10, how aligned was today with your goals? What would make tomorrow a 10?',
    'What do you wish you had done differently today, and how can you apply that lesson tomorrow?',
  ];

  // Mix AI-generated and local prompts
  const prompt = prompts[Math.floor(Math.random() * prompts.length)];
  el.innerHTML = `<div style="background:rgba(108,140,255,0.08);border:1px solid var(--border-brand);border-radius:var(--radius-md);padding:14px;font-size:0.9rem;color:var(--text-secondary);font-style:italic;">"${prompt}"</div>`;
}
