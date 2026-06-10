/* ======================================================
   LUMINA — GOALS PAGE
   js/pages/goals.js
====================================================== */

function renderGoals() {
  const el = document.getElementById('page-goals');
  const activeGoals = LuminaState.getActiveGoals();
  const completedGoals = LuminaState.getCompletedGoals();

  const activeGoalsHTML = activeGoals.length ? activeGoals.map(g => renderGoalCard(g)).join('') :
    `<div class="empty-state"><h3>No active goals</h3><p>Set a goal below to get started</p></div>`;

  const completedGoalsHTML = completedGoals.length ? completedGoals.map(g => `
    <div class="goal-card" style="opacity:0.65;">
      <div class="goal-header">
        <span class="goal-title">${escapeHtml(g.title)}</span>
        <button class="btn btn-ghost btn-sm" onclick="deleteGoal('${g.id}')">Delete</button>
      </div>
      <div class="goal-meta">${escapeHtml(g.subject || 'Goal')} · Completed ${formatDate(g.completedAt || g.createdAt)}</div>
    </div>
  `).join('') : '';

  el.innerHTML = `
    <div class="page-header">
      <h1>Goals</h1>
      <p>Set meaningful goals and track your progress — your way</p>
    </div>

    <div class="goals-layout">
      <div class="goals-main">
        ${activeGoalsHTML}
        ${completedGoals.length > 0 ? `
          <div class="section-header" style="margin-top:24px;">
            <div class="section-title">Completed (${completedGoals.length})</div>
          </div>
          ${completedGoalsHTML}
        ` : ''}
      </div>

      <div>
        <div class="goal-add-form">
          <div style="font-size:0.9rem;font-weight:700;margin-bottom:4px;">Add New Goal</div>
          <p style="font-size:0.8rem;color:var(--text-muted);">Goals keep you accountable and give your studying direction.</p>
          <div class="form-group">
            <label class="form-label" for="new-goal-title">Goal</label>
            <input class="form-input" id="new-goal-title" type="text" placeholder="e.g. Finish Chapter 5 by Friday" />
          </div>
          <div class="form-group">
            <label class="form-label" for="new-goal-subject">Subject <span class="form-label-hint">(optional)</span></label>
            <input class="form-input" id="new-goal-subject" type="text" placeholder="e.g. Maths, Biology..." />
          </div>
          <div class="form-group">
            <label class="form-label" for="new-goal-deadline">Deadline <span class="form-label-hint">(optional)</span></label>
            <input class="form-input" id="new-goal-deadline" type="date" />
          </div>
          <div class="form-group">
            <label class="form-label" for="new-goal-desc">Why this goal matters <span class="form-label-hint">(optional)</span></label>
            <textarea class="form-textarea" id="new-goal-desc" rows="2" placeholder="Writing your 'why' increases follow-through..."></textarea>
          </div>
          <button class="btn btn-primary w-full" onclick="addNewGoal()">Set This Goal</button>
        </div>

        <div class="card card-sm" style="margin-top:16px;">
          <div class="section-title" style="font-size:0.85rem;margin-bottom:12px;">Goal-Setting Tips</div>
          <div style="display:flex;flex-direction:column;gap:10px;font-size:0.82rem;color:var(--text-secondary);">
            <div>Break big goals into small daily tasks</div>
            <div>Attach a deadline to create urgency</div>
            <div>Review goals weekly and adjust if needed</div>
            <div>Celebrate every completed goal</div>
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderGoalCard(g) {
  const daysLeft = g.deadline ? Math.ceil((new Date(g.deadline) - new Date()) / (1000 * 60 * 60 * 24)) : null;
  const isOverdue = daysLeft !== null && daysLeft < 0;
  const daysLabel = daysLeft === null ? '' : isOverdue ? `${Math.abs(daysLeft)}d overdue` : daysLeft === 0 ? 'Due today!' : `${daysLeft}d left`;

  return `
    <div class="goal-card">
      <div class="goal-header">
        <span class="goal-title">${escapeHtml(g.title)}</span>
        <div style="display:flex;gap:6px;align-items:center;">
          ${g.subject ? `<span class="badge badge-brand">${escapeHtml(g.subject)}</span>` : ''}
          <button class="btn btn-ghost btn-sm" onclick="deleteGoal('${g.id}')">Delete</button>
        </div>
      </div>
      ${g.description ? `<div style="font-size:0.82rem;color:var(--text-muted);margin-bottom:8px;">${escapeHtml(g.description)}</div>` : ''}
      <div class="goal-meta">${daysLabel}</div>
      <div class="goal-progress-label">
        <span>${g.progress || 0}% complete</span>
        <button class="btn btn-ghost btn-sm" style="font-size:0.75rem;" onclick="markGoalComplete('${g.id}')">Mark complete</button>
      </div>
      <div class="progress-bar" style="margin-bottom:12px;"><div class="progress-fill" style="width:${g.progress || 0}%"></div></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;">
        <button class="btn btn-ghost btn-sm" onclick="updateProgress('${g.id}', ${Math.min(100, (g.progress || 0) + 25)})">+25%</button>
        <button class="btn btn-ghost btn-sm" onclick="updateProgress('${g.id}', ${Math.min(100, (g.progress || 0) + 50)})">+50%</button>
        <button class="btn btn-secondary btn-sm" onclick="breakGoalDown('${g.id}')">Break it down</button>
      </div>
      <div id="goal-breakdown-${g.id}" class="hidden" style="margin-top:12px;background:var(--bg-elevated);border-radius:var(--radius-md);padding:12px;font-size:0.85rem;"></div>
    </div>
  `;
}

function addNewGoal() {
  const title = document.getElementById('new-goal-title').value.trim();
  if (!title) { showToast('Please enter a goal title', 'warning'); return; }

  const subject = document.getElementById('new-goal-subject').value.trim();
  const deadline = document.getElementById('new-goal-deadline').value;
  const description = document.getElementById('new-goal-desc').value.trim();

  LuminaState.addGoal({ title, subject, deadline, description });
  showToast(`Goal set: "${title}"`, 'success');

  // Clear form
  document.getElementById('new-goal-title').value = '';
  document.getElementById('new-goal-subject').value = '';
  document.getElementById('new-goal-deadline').value = '';
  document.getElementById('new-goal-desc').value = '';

  renderGoals();
}

function updateProgress(id, newProgress) {
  LuminaState.updateGoalProgress(id, newProgress);
  if (newProgress >= 100) {
    showToast('Goal completed! Amazing work!', 'success', 5000);
  }
  renderGoals();
}

function markGoalComplete(id) {
  const goal = LuminaState.goals.find(g => g.id === id);
  if (goal) {
    goal.progress = 100;
    goal.completed = true;
    goal.completedAt = new Date().toISOString();
    LuminaState.save();
    showToast(`"${goal.title}" completed! Well done!`, 'success', 5000);
    renderGoals();
  }
}

function deleteGoal(id) {
  LuminaState.goals = LuminaState.goals.filter(g => g.id !== id);
  LuminaState.save();
  renderGoals();
}

async function breakGoalDown(goalId) {
  const goal = LuminaState.goals.find(g => g.id === goalId);
  if (!goal) return;

  const breakdownEl = document.getElementById(`goal-breakdown-${goalId}`);
  breakdownEl.classList.remove('hidden');
  breakdownEl.innerHTML = '<div class="ai-loading"><div class="ai-spinner"></div><span>Creating a step-by-step plan...</span></div>';

  const prompt = `Break down this student goal into 5-7 specific, actionable tasks that can each be completed in one study session (30-60 min):

Goal: "${goal.title}"
Subject: ${goal.subject || 'General'}
Description: ${goal.description || 'None given'}
${goal.deadline ? `Deadline: ${formatDate(goal.deadline)}` : ''}

Format each task as: "Task name — Brief description of what to do in this session"
Make tasks concrete and encouraging.`;

  await GeminiAI.streamToElement(prompt, breakdownEl);
}
