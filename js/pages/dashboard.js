/* ======================================================
   LUMINA — DASHBOARD PAGE
   js/pages/dashboard.js
====================================================== */

function renderDashboard() {
  const user = LuminaState.user;
  const el = document.getElementById('page-dashboard');

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  const todayLog = LuminaState.getTodayWellbeing();
  const activeGoals = LuminaState.getActiveGoals();
  const materials = LuminaState.materials;
  const quizzes = LuminaState.quizHistory;
  const streak = calculateStreak();
  const burnoutRisk = LuminaState.getBurnoutRisk();

  // Wellbeing snapshot
  const wellbeingSnapshotHTML = todayLog ? `
    <div class="wellbeing-snapshot">
      <div class="wellbeing-snap-title">Today's Wellbeing</div>
      <div class="wellbeing-bars">
        <div class="wb-bar-row">
          <span class="wb-bar-label">Energy</span>
          <div class="wb-bar"><div class="wb-bar-fill energy" style="width:${todayLog.energy * 10}%"></div></div>
          <span class="wb-bar-val">${todayLog.energy}</span>
        </div>
        <div class="wb-bar-row">
          <span class="wb-bar-label">Stress</span>
          <div class="wb-bar"><div class="wb-bar-fill stress" style="width:${todayLog.stress * 10}%"></div></div>
          <span class="wb-bar-val">${todayLog.stress}</span>
        </div>
        <div class="wb-bar-row">
          <span class="wb-bar-label">Drive</span>
          <div class="wb-bar"><div class="wb-bar-fill motivation" style="width:${todayLog.motivation * 10}%"></div></div>
          <span class="wb-bar-val">${todayLog.motivation}</span>
        </div>
      </div>
    </div>
  ` : `
    <div class="wellbeing-snapshot">
      <div class="wellbeing-snap-title">Today's Wellbeing</div>
      <div style="padding:16px 0;text-align:center;">
        <p style="color:var(--text-muted);font-size:0.85rem;margin-bottom:12px;">No check-in yet today</p>
        <button class="btn btn-primary btn-sm" onclick="openModal('checkin-modal')">Check in now</button>
      </div>
    </div>
  `;

  // Active goals
  const goalsHTML = activeGoals.length ? activeGoals.slice(0, 3).map(g => `
    <div class="goal-card card-sm" style="margin-bottom:8px;">
      <div class="goal-header">
        <span class="goal-title">${escapeHtml(g.title)}</span>
        <span class="badge badge-brand">${g.subject || 'Goal'}</span>
      </div>
      <div class="goal-progress-label"><span>${g.progress || 0}%</span><span>${g.deadline ? 'Due ' + formatDate(g.deadline) : 'No deadline'}</span></div>
      <div class="progress-bar"><div class="progress-fill" style="width:${g.progress || 0}%"></div></div>
    </div>
  `).join('') : `<div class="empty-state" style="padding:24px;"><p style="color:var(--text-muted);font-size:0.85rem;">No goals yet. <button class="btn btn-ghost btn-sm" onclick="navigate('goals')" style="display:inline-flex;">Set a goal →</button></p></div>`;

  // Recent materials
  const recentHTML = materials.slice(0, 5).map(m => `
    <div class="material-item" onclick="openMaterialViewer('${m.id}')">
      <div class="material-info">
        <div class="material-title">${escapeHtml(m.title)}</div>
        <div class="material-meta">${m.subject || 'Study Material'} · ${timeAgo(m.createdAt)}</div>
      </div>
    </div>
  `).join('') || `<div class="empty-state" style="padding:24px;"><p style="color:var(--text-muted);font-size:0.85rem;">No materials yet. <button class="btn btn-ghost btn-sm" onclick="openUploadModal()" style="display:inline-flex;">Upload material →</button></p></div>`;

  // Personalized motivational tip
  const tips = [
    `Remember: consistency > perfection. Even 20 minutes counts.`,
    `"You don't have to be great to start, but you have to start to be great."`,
    `The best time to study was yesterday. The second best time is now.`,
    `Your brain needs sleep to consolidate what you learn. Don't skip rest!`,
    `Taking breaks isn't slacking — it's part of how your brain learns.`,
    `One concept fully understood is worth ten concepts half-remembered.`,
  ];
  const tip = tips[new Date().getDay() % tips.length];

  el.innerHTML = `
    <div class="floating-orb orb-1"></div>
    <div class="floating-orb orb-2"></div>

    <div class="dashboard-greeting">
      <div class="greeting-name">${greeting}, ${escapeHtml(user?.name || 'there')}!</div>
      <div class="greeting-subtitle">${escapeHtml(tip)}</div>
      <div class="greeting-actions">
        <button class="btn btn-primary" onclick="openUploadModal()">Add Material</button>
        <button class="btn btn-secondary" onclick="openModal('checkin-modal')">Check In</button>
        <button class="btn btn-ghost" onclick="navigate('ai-coach')">Talk to Coach</button>
      </div>
    </div>

    <div class="dashboard-stats">
      <div class="stat-card hover-lift">
        <span class="stat-value" style="color:var(--brand-primary)">${materials.length}</span>
        <span class="stat-label">Materials</span>
        <span class="stat-change up">↑ ${materials.filter(m => {
          const d = new Date(m.createdAt);
          return d > new Date(Date.now() - 7*24*60*60*1000);
        }).length} this week</span>
      </div>
      <div class="stat-card hover-lift">
        <span class="stat-value" style="color:var(--brand-amber)">${streak}</span>
        <span class="stat-label">Day Streak</span>
        <span class="stat-change up">Keep it going!</span>
      </div>
      <div class="stat-card hover-lift">
        <span class="stat-value" style="color:var(--brand-accent)">${quizzes.length}</span>
        <span class="stat-label">Quizzes Done</span>
        <span class="stat-change up">${quizzes.length > 0 ? 'Avg: ' + Math.round(quizzes.reduce((a, q) => a + (q.score / q.total * 100), 0) / quizzes.length) + '%' : 'Get started!'}</span>
      </div>
      <div class="stat-card hover-lift">
        <span class="stat-value" style="color:var(--brand-secondary)">${activeGoals.length}</span>
        <span class="stat-label">Active Goals</span>
        <span class="stat-change ${LuminaState.getCompletedGoals().length > 0 ? 'up' : ''}">${LuminaState.getCompletedGoals().length} completed</span>
      </div>
    </div>

    <div class="dashboard-grid">
      <div class="dashboard-main">
        <div class="card">
          <div class="section-header">
            <div>
              <div class="section-title">Recent Materials</div>
              <div class="section-subtitle">Your uploaded study content</div>
            </div>
            <button class="btn btn-ghost btn-sm" onclick="navigate('study-hub')">View all →</button>
          </div>
          <div class="material-list">${recentHTML}</div>
        </div>

        <div class="card">
          <div class="section-header">
            <div>
              <div class="section-title">Active Goals</div>
              <div class="section-subtitle">Your current objectives</div>
            </div>
            <button class="btn btn-ghost btn-sm" onclick="navigate('goals')">Manage →</button>
          </div>
          ${goalsHTML}
        </div>
      </div>

      <div class="dashboard-side">
        ${wellbeingSnapshotHTML}

        <div class="card card-sm">
          <div class="section-title" style="font-size:0.88rem;margin-bottom:12px;">Quick Actions</div>
          <div style="display:flex;flex-direction:column;gap:8px;">
            <button class="btn btn-ghost btn-sm" style="justify-content:flex-start;" onclick="navigate('quiz')">Take a quiz</button>
            <button class="btn btn-ghost btn-sm" style="justify-content:flex-start;" onclick="navigate('analytics')">View analytics</button>
            <button class="btn btn-ghost btn-sm" style="justify-content:flex-start;" onclick="navigate('wellbeing')">Write in journal</button>
            <button class="btn btn-panic btn-sm" style="justify-content:flex-start;width:100%;" onclick="activatePanicMode()">Panic Mode</button>
          </div>
        </div>

        ${burnoutRisk > 50 ? `
        <div class="card card-sm" style="border-color:rgba(255,71,87,0.3);background:rgba(255,71,87,0.05);">
          <div class="section-title" style="color:#ff6b81;font-size:0.88rem;margin-bottom:8px;">Wellbeing Alert</div>
          <p style="font-size:0.82rem;color:var(--text-secondary);margin-bottom:12px;">Your recent logs suggest elevated stress (${burnoutRisk}% burnout risk). Please take care of yourself.</p>
          <button class="btn btn-ghost btn-sm" onclick="navigate('wellbeing')">View wellbeing tips →</button>
        </div>` : ''}
      </div>
    </div>
  `;
}

function calculateStreak() {
  const logs = LuminaState.wellbeingLogs;
  if (!logs.length) return 0;

  const today = new Date().toDateString();
  let streak = 0;
  let checkDate = new Date();

  for (let i = 0; i < 30; i++) {
    const dateStr = checkDate.toDateString();
    const hasLog = logs.some(l => new Date(l.date).toDateString() === dateStr);
    if (hasLog) {
      streak++;
      checkDate.setDate(checkDate.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}

function openMaterialViewer(materialId) {
  const mat = LuminaState.materials.find(m => m.id === materialId);
  if (!mat) return;
  navigate('study-hub');
  setTimeout(() => openMaterialDetail(mat), 100);
}
