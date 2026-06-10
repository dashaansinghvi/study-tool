/* ======================================================
   LUMINA — ANALYTICS PAGE
   js/pages/analytics.js
====================================================== */

function renderAnalytics() {
  const el = document.getElementById('page-analytics');
  const logs = LuminaState.wellbeingLogs;
  const quizHistory = LuminaState.quizHistory;
  const materials = LuminaState.materials;
  const goals = LuminaState.goals;

  // Build last 7 days of stress/energy data
  const last7Days = getLast7Days();
  const stressData = last7Days.map(d => {
    const log = logs.find(l => new Date(l.date).toDateString() === d.toDateString());
    return log ? log.stress : null;
  });
  const energyData = last7Days.map(d => {
    const log = logs.find(l => new Date(l.date).toDateString() === d.toDateString());
    return log ? log.energy : null;
  });
  const dayLabels = last7Days.map(d => d.toLocaleDateString('en-GB', { weekday: 'short' }));

  // Subject breakdown from materials
  const subjectCounts = {};
  materials.forEach(m => {
    const s = m.subject || 'Other';
    subjectCounts[s] = (subjectCounts[s] || 0) + 1;
  });

  // Quiz performance by subject/topic
  const avgScore = quizHistory.length
    ? Math.round(quizHistory.reduce((a, q) => a + (q.score / q.total * 100), 0) / quizHistory.length)
    : 0;

  // Completion rate
  const completedGoals = goals.filter(g => g.completed).length;
  const goalCompletionRate = goals.length ? Math.round(completedGoals / goals.length * 100) : 0;

  const weeklyBars = dayLabels.map((label, i) => {
    const stressH = stressData[i] !== null ? (stressData[i] / 10) * 100 : 0;
    const energyH = energyData[i] !== null ? (energyData[i] / 10) * 100 : 0;
    return `
      <div class="bar-col">
        <div style="display:flex;gap:3px;align-items:flex-end;height:100px;">
          <div class="bar-fill" style="height:${stressH}%;background:linear-gradient(180deg,#ff6b81,#ff4757);width:14px;border-radius:3px 3px 0 0;" title="Stress: ${stressData[i] ?? 'N/A'}"></div>
          <div class="bar-fill" style="height:${energyH}%;background:var(--gradient-accent);width:14px;border-radius:3px 3px 0 0;" title="Energy: ${energyData[i] ?? 'N/A'}"></div>
        </div>
        <div class="bar-label">${label}</div>
      </div>`;
  }).join('');

  // Subject mastery from quiz history
  const topicScores = {};
  quizHistory.forEach(q => {
    if (!topicScores[q.topic]) topicScores[q.topic] = { score: 0, total: 0, count: 0 };
    topicScores[q.topic].score += q.score;
    topicScores[q.topic].total += q.total;
    topicScores[q.topic].count++;
  });

  const masteryRows = Object.entries(topicScores)
    .map(([topic, d]) => ({ topic, pct: Math.round(d.score / d.total * 100), count: d.count }))
    .sort((a, b) => b.pct - a.pct)
    .slice(0, 6)
    .map(d => `
      <div class="mastery-row">
        <div class="mastery-name" title="${escapeHtml(d.topic)}">${escapeHtml(truncate(d.topic, 16))}</div>
        <div class="mastery-bar"><div class="mastery-fill" style="width:${d.pct}%;background:${d.pct >= 70 ? 'var(--gradient-accent)' : d.pct >= 50 ? 'var(--gradient-amber)' : 'var(--gradient-panic)'};"></div></div>
        <div class="mastery-pct">${d.pct}%</div>
      </div>
    `).join('') || '<p style="color:var(--text-muted);font-size:0.85rem;">Take some quizzes to see your mastery here</p>';

  // Weekly insight (AI-generated)
  const insight = generateLocalInsight(logs, quizHistory, goals);

  el.innerHTML = `
    <div class="page-header">
      <h1>Analytics</h1>
      <p>Understand your patterns, celebrate your progress</p>
    </div>

    <!-- Summary Stats -->
    <div class="dashboard-stats" style="margin-bottom:24px;">
      <div class="stat-card">
        <span class="stat-value" style="color:var(--brand-primary)">${materials.length}</span>
        <span class="stat-label">Total Materials</span>
      </div>
      <div class="stat-card">
        <span class="stat-value" style="color:var(--brand-accent)">${avgScore}%</span>
        <span class="stat-label">Avg Quiz Score</span>
        <span class="stat-change ${avgScore >= 70 ? 'up' : 'down'}">${quizHistory.length} quizzes taken</span>
      </div>
      <div class="stat-card">
        <span class="stat-value" style="color:var(--brand-amber)">${goalCompletionRate}%</span>
        <span class="stat-label">Goal Completion</span>
        <span class="stat-change">${completedGoals}/${goals.length} goals done</span>
      </div>
      <div class="stat-card">
        <span class="stat-value" style="color:var(--brand-secondary)">${logs.length}</span>
        <span class="stat-label">Days Tracked</span>
        <span class="stat-change up">Keep checking in!</span>
      </div>
    </div>

    <div class="analytics-grid">
      <!-- Weekly Wellbeing Chart -->
      <div class="chart-card analytics-full">
        <div class="chart-title">7-Day Stress & Energy Trend</div>
        <div style="display:flex;gap:12px;margin-bottom:8px;font-size:0.75rem;">
          <span style="display:flex;align-items:center;gap:4px;"><span style="width:10px;height:10px;background:#ff4757;border-radius:2px;display:inline-block;"></span> Stress</span>
          <span style="display:flex;align-items:center;gap:4px;"><span style="width:10px;height:10px;background:var(--brand-accent);border-radius:2px;display:inline-block;"></span> Energy</span>
        </div>
        <div class="bar-chart" style="gap:12px;">${weeklyBars}</div>
        ${logs.length === 0 ? '<p style="color:var(--text-muted);font-size:0.85rem;margin-top:12px;">Check in daily to see your trend here</p>' : ''}
      </div>

      <!-- Topic Mastery -->
      <div class="chart-card">
        <div class="chart-title">Topic Mastery (from quizzes)</div>
        <div class="subject-mastery">${masteryRows}</div>
      </div>

      <!-- AI Insight -->
      <div class="chart-card">
        <div class="chart-title">Lumina's Insight</div>
        <div style="font-size:0.88rem;line-height:1.7;color:var(--text-secondary);">
          ${insight}
        </div>
        <div style="margin-top:16px;">
          <button class="btn btn-ghost btn-sm" onclick="generateAIInsight()">Get deeper AI analysis</button>
        </div>
        <div id="ai-insight-output" style="margin-top:12px;"></div>
      </div>

      <!-- Quiz History -->
      <div class="chart-card analytics-full">
        <div class="chart-title">Quiz History (Last 10)</div>
        ${quizHistory.length ? `
        <div style="overflow-x:auto;">
          <table style="width:100%;border-collapse:collapse;font-size:0.85rem;">
            <thead>
              <tr style="border-bottom:1px solid var(--border-subtle);">
                <th style="text-align:left;padding:8px;color:var(--text-muted);font-weight:600;">Topic</th>
                <th style="text-align:left;padding:8px;color:var(--text-muted);font-weight:600;">Difficulty</th>
                <th style="text-align:center;padding:8px;color:var(--text-muted);font-weight:600;">Score</th>
                <th style="text-align:right;padding:8px;color:var(--text-muted);font-weight:600;">Date</th>
              </tr>
            </thead>
            <tbody>
              ${quizHistory.slice(-10).reverse().map(q => {
                const pct = Math.round(q.score / q.total * 100);
                const color = pct >= 70 ? 'var(--brand-accent)' : pct >= 50 ? 'var(--brand-amber)' : 'var(--brand-coral)';
                return `<tr style="border-bottom:1px solid var(--border-subtle);">
                  <td style="padding:10px 8px;">${escapeHtml(q.topic)}</td>
                  <td style="padding:10px 8px;"><span class="badge ${q.difficulty === 'Easy' ? 'badge-accent' : q.difficulty === 'Medium' ? 'badge-amber' : 'badge-coral'}">${q.difficulty}</span></td>
                  <td style="padding:10px 8px;text-align:center;font-weight:700;color:${color};">${q.score}/${q.total} (${pct}%)</td>
                  <td style="padding:10px 8px;text-align:right;color:var(--text-muted);">${formatDate(q.date)}</td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>` : `<div class="empty-state"><p style="color:var(--text-muted)">Take quizzes to see your history here</p></div>`}
      </div>
    </div>
  `;
}

function getLast7Days() {
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push(d);
  }
  return days;
}

function generateLocalInsight(logs, quizHistory, goals) {
  if (!logs.length && !quizHistory.length) {
    return `You're just getting started! Check in daily and take quizzes to see personalised insights here. Every day of tracking is a step forward.`;
  }

  const insights = [];

  if (logs.length >= 3) {
    const recent = logs.slice(-7);
    const avgStress = recent.reduce((a, l) => a + l.stress, 0) / recent.length;
    const avgEnergy = recent.reduce((a, l) => a + l.energy, 0) / recent.length;

    if (avgStress > 7) {
      insights.push(`Your stress has been elevated recently (avg ${avgStress.toFixed(1)}/10). Consider scheduling more breaks and reviewing your workload.`);
    } else if (avgEnergy < 4) {
      insights.push(`Your energy levels have been low. Make sure you're getting enough sleep and taking proper breaks between study sessions.`);
    } else {
      insights.push(`Your stress and energy levels look balanced recently. Keep up your current routine!`);
    }
  }

  if (quizHistory.length >= 3) {
    const recent = quizHistory.slice(-5);
    const avgScore = recent.reduce((a, q) => a + (q.score / q.total * 100), 0) / recent.length;
    if (avgScore >= 75) {
      insights.push(`You're performing really well on quizzes (avg ${Math.round(avgScore)}%)! Try increasing the difficulty to keep challenging yourself.`);
    } else if (avgScore < 50) {
      insights.push(`Your quiz scores (avg ${Math.round(avgScore)}%) suggest these topics need more revision time. Try re-reading your materials and asking the AI coach to explain concepts differently.`);
    } else {
      insights.push(`You're making solid progress on quizzes (avg ${Math.round(avgScore)}%). Focus on the topics where you scored lowest.`);
    }
  }

  const activeGoals = goals.filter(g => !g.completed);
  const overdueGoals = activeGoals.filter(g => g.deadline && new Date(g.deadline) < new Date());
  if (overdueGoals.length > 0) {
    insights.push(`You have ${overdueGoals.length} overdue goal(s). Don't worry — just update the deadlines to be realistic and keep moving forward.`);
  }

  return insights.join('<br><br>') || 'Keep tracking your progress daily for personalised insights!';
}

async function generateAIInsight() {
  const outputEl = document.getElementById('ai-insight-output');
  outputEl.innerHTML = '<div class="ai-loading"><div class="ai-spinner"></div><span>Analysing your data...</span></div>';

  const logs = LuminaState.wellbeingLogs;
  const quizHistory = LuminaState.quizHistory;
  const goals = LuminaState.goals;
  const materials = LuminaState.materials;

  const dataStr = `
Study Materials: ${materials.length} uploaded
Wellbeing logs: ${logs.length} entries
Recent stress avg: ${logs.length ? (logs.slice(-7).reduce((a, l) => a + l.stress, 0) / Math.min(7, logs.slice(-7).length)).toFixed(1) : 'N/A'}/10
Recent energy avg: ${logs.length ? (logs.slice(-7).reduce((a, l) => a + l.energy, 0) / Math.min(7, logs.slice(-7).length)).toFixed(1) : 'N/A'}/10
Quizzes taken: ${quizHistory.length}
Average quiz score: ${quizHistory.length ? Math.round(quizHistory.reduce((a, q) => a + (q.score / q.total * 100), 0) / quizHistory.length) : 0}%
Active goals: ${goals.filter(g => !g.completed).length}
Completed goals: ${goals.filter(g => g.completed).length}
`;

  const prompt = `Analyse this student's learning data and provide personalised, actionable recommendations:

${dataStr}

Provide:
1. **What's going well** (2-3 genuine positives)
2. **Key areas to improve** (2-3 specific suggestions)
3. **This week's priority action** (1 concrete thing to do)
4. **A motivational message** tailored to their situation

Be warm, honest, and specific. Don't be vague or generic.`;

  await GeminiAI.streamToElement(prompt, outputEl);
}
