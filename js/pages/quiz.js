/* ======================================================
   LUMINA — QUIZ PAGE
   js/pages/quiz.js
====================================================== */

let quizState = {
  questions: [],
  currentIndex: 0,
  answers: [],
  score: 0,
  phase: 'setup', // setup | active | results
};

function renderQuiz() {
  const el = document.getElementById('page-quiz');

  switch (quizState.phase) {
    case 'setup': renderQuizSetup(el); break;
    case 'active': renderQuizActive(el); break;
    case 'results': renderQuizResults(el); break;
  }
}

function renderQuizSetup(el) {
  const materials = LuminaState.materials;
  const materialOptions = materials.map(m => `<option value="${m.id}">${escapeHtml(m.title)}</option>`).join('');

  const recentHistory = LuminaState.quizHistory.slice(-5).reverse();
  const historyHTML = recentHistory.length ? recentHistory.map(q => `
    <div style="display:flex;align-items:center;justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--border-subtle);">
      <div>
        <div style="font-size:0.88rem;font-weight:600;">${escapeHtml(q.topic)}</div>
        <div style="font-size:0.75rem;color:var(--text-muted);">${q.difficulty} · ${formatDate(q.date)}</div>
      </div>
      <div style="font-weight:700;color:${q.score/q.total >= 0.7 ? 'var(--brand-accent)' : q.score/q.total >= 0.5 ? 'var(--brand-amber)' : 'var(--brand-coral)'}">
        ${q.score}/${q.total} (${Math.round(q.score/q.total*100)}%)
      </div>
    </div>
  `).join('') : '<p style="color:var(--text-muted);font-size:0.85rem;">No quiz history yet</p>';

  el.innerHTML = `
    <div class="page-header">
      <h1>Quiz Me</h1>
      <p>AI-generated questions tailored to your learning level</p>
    </div>

    <div style="display:grid;grid-template-columns:1fr 320px;gap:24px;">
      <div class="quiz-setup">
        <div style="text-align:center;margin-bottom:8px;">
          <h2 style="font-size:1.2rem;font-weight:700;">Start a Quiz</h2>
          <p style="color:var(--text-secondary);font-size:0.9rem;">AI will generate personalized questions</p>
        </div>

        <div class="form-group">
          <label class="form-label" for="quiz-topic-input">Topic or concept to quiz on</label>
          <input class="form-input" id="quiz-topic-input" type="text" placeholder="e.g. Supply and Demand, Cell Mitosis, World War 2..." />
        </div>

        <div class="form-group">
          <label class="form-label" for="quiz-material-select">Use material as context <span class="form-label-hint">(optional)</span></label>
          <select class="form-input" id="quiz-material-select">
            <option value="">No specific material</option>
            ${materialOptions}
          </select>
        </div>

        <div class="form-group">
          <label class="form-label">Difficulty</label>
          <div class="chip-group">
            <button class="chip selected" onclick="selectChip(this, 'difficulty')" id="diff-easy">Easy</button>
            <button class="chip" onclick="selectChip(this, 'difficulty')" id="diff-medium">Medium</button>
            <button class="chip" onclick="selectChip(this, 'difficulty')" id="diff-hard">Hard</button>
          </div>
        </div>

        <div class="form-group">
          <label class="form-label">Number of questions</label>
          <div class="chip-group">
            <button class="chip selected" onclick="selectChip(this, 'qcount')">5</button>
            <button class="chip" onclick="selectChip(this, 'qcount')">10</button>
            <button class="chip" onclick="selectChip(this, 'qcount')">15</button>
          </div>
        </div>

        <button class="btn btn-primary btn-lg w-full" id="start-quiz-btn" onclick="startQuiz()">
          Generate Quiz
        </button>
      </div>

      <div>
        <div class="card">
          <div class="section-title" style="font-size:0.9rem;margin-bottom:16px;">📊 Quiz History</div>
          ${historyHTML}
          ${LuminaState.quizHistory.length > 0 ? `
          <div style="margin-top:16px;">
            <div style="font-size:0.82rem;color:var(--text-muted);margin-bottom:8px;">Average score</div>
            <div style="font-size:1.4rem;font-weight:700;color:var(--brand-primary)">
              ${Math.round(LuminaState.quizHistory.reduce((a, q) => a + (q.score / q.total * 100), 0) / LuminaState.quizHistory.length)}%
            </div>
          </div>` : ''}
        </div>
      </div>
    </div>
  `;
}

async function startQuiz() {
  const topic = document.getElementById('quiz-topic-input').value.trim();
  const materialId = document.getElementById('quiz-material-select').value;
  const difficulty = getSelectedChip('difficulty') || 'Easy';
  const countStr = getSelectedChip('qcount') || '5';
  const count = parseInt(countStr);

  if (!topic) { showToast('Please enter a topic to quiz on', 'warning'); return; }

  const btn = document.getElementById('start-quiz-btn');
  btn.innerHTML = '<div class="ai-spinner" style="width:18px;height:18px;border-width:2px;display:inline-block;vertical-align:middle;"></div> Generating...';
  btn.disabled = true;

  let material = '';
  if (materialId) {
    const mat = LuminaState.materials.find(m => m.id === materialId);
    if (mat) material = mat.content;
  }

  const questions = await GeminiAI.generateQuiz(topic, difficulty.toLowerCase(), count, material);

  btn.innerHTML = 'Generate Quiz';
  btn.disabled = false;

  if (!questions.length) {
    showToast('Could not generate quiz. Please check your API key.', 'error');
    return;
  }

  quizState = {
    questions,
    topic,
    difficulty,
    currentIndex: 0,
    answers: new Array(questions.length).fill(null),
    score: 0,
    phase: 'active',
    startTime: Date.now(),
  };

  renderQuiz();
}

function renderQuizActive(el) {
  const { questions, currentIndex, answers } = quizState;
  const q = questions[currentIndex];
  const answered = answers[currentIndex];

  const optionsHTML = q.options.map((opt, i) => {
    let cls = 'quiz-option';
    if (answered !== null) {
      if (i === q.correct) cls += ' correct';
      else if (i === answered && answered !== q.correct) cls += ' incorrect';
    } else if (i === answered) cls += ' selected';
    return `<button class="quiz-option ${answered !== null ? (i === q.correct ? 'correct' : i === answered && answered !== q.correct ? 'incorrect' : '') : ''}" 
      onclick="${answered === null ? `selectAnswer(${i})` : ''}" 
      style="${answered !== null ? 'pointer-events:none;' : ''}">
      <span style="font-weight:700;color:var(--text-muted);min-width:20px;">${['A', 'B', 'C', 'D'][i]}.</span>
      <span>${escapeHtml(opt)}</span>
      ${answered !== null && i === q.correct ? '<span style="margin-left:auto;font-weight:700;color:var(--brand-accent);">✓</span>' : ''}
      ${answered !== null && i === answered && answered !== q.correct ? '<span style="margin-left:auto;font-weight:700;color:var(--brand-coral);">✗</span>' : ''}
    </button>`;
  }).join('');

  const explanationHTML = answered !== null ? `
    <div style="background:rgba(108,140,255,0.08);border:1px solid var(--border-brand);border-radius:var(--radius-md);padding:16px;margin-top:16px;">
      <div style="font-size:0.8rem;font-weight:700;color:var(--brand-primary);margin-bottom:6px;">EXPLANATION</div>
      <div style="font-size:0.88rem;color:var(--text-secondary);line-height:1.6;">${escapeHtml(q.explanation || 'No explanation provided.')}</div>
    </div>
  ` : '';

  el.innerHTML = `
    <div class="page-header">
      <h1>Quiz: ${escapeHtml(quizState.topic || 'Quiz')}</h1>
    </div>

    <div class="quiz-active">
      <div class="quiz-header">
        <div>
          <div style="font-size:0.85rem;font-weight:700;color:var(--text-secondary);">Question ${currentIndex + 1} of ${questions.length}</div>
          <div class="progress-bar" style="width:200px;margin-top:6px;"><div class="progress-fill" style="width:${((currentIndex + (answered !== null ? 1 : 0)) / questions.length) * 100}%"></div></div>
        </div>
        <div>
          <span class="badge badge-brand">${escapeHtml(quizState.difficulty || 'Medium')}</span>
        </div>
        <div style="display:flex;align-items:center;gap:8px;">
          <span style="font-size:0.82rem;color:var(--text-muted);">Score:</span>
          <span class="quiz-score-badge">${quizState.score} / ${currentIndex + (answered !== null ? 1 : 0)}</span>
        </div>
      </div>

      <div class="quiz-question-card">
        <div class="quiz-question-text">Q${currentIndex + 1}. ${escapeHtml(q.question)}</div>
        <div class="quiz-options">${optionsHTML}</div>
        ${explanationHTML}
      </div>

      <div style="display:flex;justify-content:space-between;align-items:center;">
        <button class="btn btn-ghost" onclick="exitQuiz()">✕ Exit Quiz</button>
        ${answered !== null ? `
          <button class="btn btn-primary" onclick="nextQuestion()">
            ${currentIndex < questions.length - 1 ? 'Next Question →' : 'See Results'}
          </button>
        ` : '<span style="font-size:0.85rem;color:var(--text-muted);">Select an answer to continue</span>'}
      </div>
    </div>
  `;
}

function selectAnswer(optionIndex) {
  const q = quizState.questions[quizState.currentIndex];
  quizState.answers[quizState.currentIndex] = optionIndex;
  if (optionIndex === q.correct) quizState.score++;
  renderQuizActive(document.getElementById('page-quiz'));
}

function nextQuestion() {
  if (quizState.currentIndex < quizState.questions.length - 1) {
    quizState.currentIndex++;
    renderQuizActive(document.getElementById('page-quiz'));
  } else {
    finishQuiz();
  }
}

function finishQuiz() {
  quizState.phase = 'results';

  // Save to history
  const historyEntry = {
    id: generateId(),
    topic: quizState.topic,
    difficulty: quizState.difficulty,
    score: quizState.score,
    total: quizState.questions.length,
    date: new Date().toISOString(),
    timeSeconds: Math.round((Date.now() - quizState.startTime) / 1000),
  };
  LuminaState.quizHistory.push(historyEntry);
  LuminaState.save();

  renderQuiz();
}

function renderQuizResults(el) {
  const pct = Math.round((quizState.score / quizState.questions.length) * 100);
  const message = pct >= 80 ? 'Outstanding! You really know this material.' :
    pct >= 60 ? 'Good work! A bit more practice and you\'ll nail it.' :
    pct >= 40 ? 'Keep going — mistakes are how we learn best!' :
    'This topic needs more review. Let\'s revisit the material together.';

  const wrongAnswers = quizState.questions
    .map((q, i) => ({ q, userAnswer: quizState.answers[i], correct: q.correct }))
    .filter(item => item.userAnswer !== item.correct);

  el.innerHTML = `
    <div class="page-header">
      <h1>Quiz Complete!</h1>
    </div>

    <div class="quiz-results">
      <div class="quiz-score-circle">
        <div class="score-num">${pct}%</div>
        <div class="score-denom">${quizState.score}/${quizState.questions.length}</div>
      </div>

      <div>
        <div style="font-size:1.1rem;font-weight:700;margin-bottom:8px;color:var(--text-primary);">${message}</div>
        <div style="font-size:0.85rem;color:var(--text-muted);">Topic: ${escapeHtml(quizState.topic)} · ${escapeHtml(quizState.difficulty)} · ${quizState.questions.length} questions</div>
      </div>

      ${wrongAnswers.length > 0 ? `
      <div class="quiz-feedback-summary" style="width:100%;">
        <div style="font-size:0.9rem;font-weight:700;margin-bottom:12px;color:var(--text-secondary);">Review incorrect answers (${wrongAnswers.length})</div>
        ${wrongAnswers.slice(0, 3).map(item => `
          <div style="background:rgba(248,113,113,0.07);border:1px solid rgba(248,113,113,0.2);border-radius:var(--radius-md);padding:14px;margin-bottom:10px;">
            <div style="font-size:0.88rem;font-weight:600;margin-bottom:6px;">${escapeHtml(item.q.question)}</div>
            <div style="font-size:0.82rem;color:var(--brand-coral);">Your answer: ${item.userAnswer !== null ? escapeHtml(item.q.options[item.userAnswer]) : 'Not answered'}</div>
            <div style="font-size:0.82rem;color:var(--brand-accent);">Correct: ${escapeHtml(item.q.options[item.correct])}</div>
            <div style="font-size:0.8rem;color:var(--text-muted);margin-top:6px;">${escapeHtml(item.q.explanation || '')}</div>
          </div>
        `).join('')}
      </div>` : `
      <div style="background:rgba(52,211,153,0.1);border:1px solid rgba(52,211,153,0.3);border-radius:var(--radius-lg);padding:20px;text-align:center;">
        <div style="font-size:0.9rem;font-weight:600;color:var(--brand-accent);">Perfect score! All questions correct!</div>
      </div>`}

      <div style="display:flex;gap:12px;flex-wrap:wrap;justify-content:center;">
        <button class="btn btn-primary" onclick="quizState.phase='setup';renderQuiz()">New Quiz</button>
        <button class="btn btn-secondary" onclick="retakeQuiz()">Retake Same Quiz</button>
        <button class="btn btn-ghost" onclick="navigate('ai-coach')">Discuss with Coach</button>
      </div>
    </div>
  `;
}

function retakeQuiz() {
  quizState.currentIndex = 0;
  quizState.answers = new Array(quizState.questions.length).fill(null);
  quizState.score = 0;
  quizState.phase = 'active';
  quizState.startTime = Date.now();
  renderQuiz();
}

function exitQuiz() {
  quizState.phase = 'setup';
  renderQuiz();
}
