/* ======================================================
   LUMINA — GLOBAL STATE MANAGEMENT
   js/state.js
====================================================== */

const LuminaState = {
  // User profile
  user: null,

  // All study materials
  materials: [],

  // Wellbeing logs
  wellbeingLogs: [],

  // Goals
  goals: [],

  // Quiz history
  quizHistory: [],

  // Chat history per session
  chatMessages: [],

  // Active panic mode data
  panicData: null,

  // Current navigation
  currentPage: 'dashboard',

  // Settings
  settings: {
    apiKey: '',
    model: 'gemini-2.0-flash',
    notifications: true,
    theme: 'dark',
  },

  // ── Persistence ──

  save() {
    try {
      localStorage.setItem('lumina_user', JSON.stringify(this.user));
      localStorage.setItem('lumina_materials', JSON.stringify(this.materials));
      localStorage.setItem('lumina_wellbeing', JSON.stringify(this.wellbeingLogs));
      localStorage.setItem('lumina_goals', JSON.stringify(this.goals));
      localStorage.setItem('lumina_quiz_history', JSON.stringify(this.quizHistory));
      localStorage.setItem('lumina_settings', JSON.stringify(this.settings));
      if (this.panicData) {
        localStorage.setItem('lumina_panic', JSON.stringify(this.panicData));
      }
    } catch (e) {
      console.warn('Lumina: Could not persist state.', e);
    }
  },

  load() {
    try {
      const user = localStorage.getItem('lumina_user');
      if (user) this.user = JSON.parse(user);

      const materials = localStorage.getItem('lumina_materials');
      if (materials) this.materials = JSON.parse(materials);

      const wellbeing = localStorage.getItem('lumina_wellbeing');
      if (wellbeing) this.wellbeingLogs = JSON.parse(wellbeing);

      const goals = localStorage.getItem('lumina_goals');
      if (goals) this.goals = JSON.parse(goals);

      const quizHistory = localStorage.getItem('lumina_quiz_history');
      if (quizHistory) this.quizHistory = JSON.parse(quizHistory);

      const settings = localStorage.getItem('lumina_settings');
      if (settings) this.settings = { ...this.settings, ...JSON.parse(settings) };

      const panic = localStorage.getItem('lumina_panic');
      if (panic) this.panicData = JSON.parse(panic);
    } catch (e) {
      console.warn('Lumina: Could not load state.', e);
    }
  },

  clearPanic() {
    this.panicData = null;
    localStorage.removeItem('lumina_panic');
  },

  // ── Computed ──

  getTodayWellbeing() {
    const today = new Date().toDateString();
    return this.wellbeingLogs.find(l => new Date(l.date).toDateString() === today) || null;
  },

  getStudyTimeToday() {
    const today = new Date().toDateString();
    const logs = this.wellbeingLogs.filter(l => new Date(l.date).toDateString() === today);
    return logs.reduce((acc, l) => acc + (l.studyMinutes || 0), 0);
  },

  getCompletedGoals() {
    return this.goals.filter(g => g.completed);
  },

  getActiveGoals() {
    return this.goals.filter(g => !g.completed);
  },

  addMaterial(material) {
    material.id = `mat_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    material.createdAt = new Date().toISOString();
    material.wordCount = material.content ? material.content.split(/\s+/).length : 0;
    this.materials.unshift(material);
    this.save();
    return material;
  },

  addGoal(goal) {
    goal.id = `goal_${Date.now()}`;
    goal.createdAt = new Date().toISOString();
    goal.completed = false;
    goal.progress = 0;
    this.goals.push(goal);
    this.save();
    return goal;
  },

  updateGoalProgress(id, progress) {
    const goal = this.goals.find(g => g.id === id);
    if (goal) {
      goal.progress = Math.min(100, Math.max(0, progress));
      if (goal.progress >= 100) goal.completed = true;
      this.save();
    }
  },

  getRecentWellbeingTrend() {
    const last7 = this.wellbeingLogs.slice(-7);
    if (!last7.length) return null;
    const avgStress = last7.reduce((a, b) => a + b.stress, 0) / last7.length;
    const avgEnergy = last7.reduce((a, b) => a + b.energy, 0) / last7.length;
    const avgMotivation = last7.reduce((a, b) => a + b.motivation, 0) / last7.length;
    return { avgStress, avgEnergy, avgMotivation };
  },

  getBurnoutRisk() {
    const trend = this.getRecentWellbeingTrend();
    if (!trend) return 20;
    // High stress + low energy + low motivation = burnout risk
    const risk = (trend.avgStress / 10) * 50 + ((10 - trend.avgEnergy) / 10) * 30 + ((10 - trend.avgMotivation) / 10) * 20;
    return Math.round(Math.min(100, Math.max(0, risk)));
  }
};

// ── Utilities ──
function generateId() {
  return `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function formatDate(dateStr) {
  return new Date(dateStr).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function timeAgo(dateStr) {
  const now = Date.now();
  const then = new Date(dateStr).getTime();
  const diff = now - then;
  if (diff < 60000) return 'just now';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
  return `${Math.floor(diff / 86400000)}d ago`;
}

function truncate(str, len = 80) {
  if (!str) return '';
  return str.length > len ? str.slice(0, len) + '...' : str;
}

function escapeHtml(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function showToast(message, type = 'info', duration = 3500) {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  const icons = { success: '', error: '', warning: '', info: '' };
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span>${icons[type] || ''}</span><span>${escapeHtml(message)}</span>`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(20px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

// Simple markdown-like parser for AI responses
function renderMarkdown(text) {
  if (!text) return '';
  return text
    .replace(/^### (.*$)/gim, '<h3>$1</h3>')
    .replace(/^## (.*$)/gim, '<h2>$1</h2>')
    .replace(/^# (.*$)/gim, '<h1>$1</h1>')
    .replace(/\*\frac/g, '') // Make math block parsing cleaner if any
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    .replace(/`(.*?)`/g, '<code>$1</code>')
    .replace(/^> (.*$)/gim, '<blockquote>$1</blockquote>')
    .replace(/^\- (.*$)/gim, '<li>$1</li>')
    .replace(/(<li>.*<\/li>)/gs, '<ul>$1</ul>')
    .replace(/\n\n/g, '</p><p>')
    .replace(/^(?!<[hublpco])(.*)/gim, (m, p1) => p1 ? `<p>${p1}</p>` : '')
    .replace(/<p><\/p>/g, '');
}

function applyThemeSetting(theme) {
  if (theme === 'light') {
    document.documentElement.classList.add('light');
    document.body.classList.add('light');
  } else {
    document.documentElement.classList.remove('light');
    document.body.classList.remove('light');
  }
}
