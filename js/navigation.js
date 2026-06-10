/* ======================================================
   LUMINA — NAVIGATION & MODAL LOGIC
   js/navigation.js
====================================================== */

function navigate(page) {
  // Deactivate all pages
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

  // Activate selected page
  const pageEl = document.getElementById(`page-${page}`);
  const navEl = document.getElementById(`nav-${page}`);
  if (pageEl) pageEl.classList.add('active');
  if (navEl) navEl.classList.add('active');

  LuminaState.currentPage = page;

  // Render page content
  renderPage(page);
}

function renderPage(page) {
  switch (page) {
    case 'dashboard': renderDashboard(); break;
    case 'study-hub': renderStudyHub(); break;
    case 'ai-coach': renderAICoach(); break;
    case 'quiz': renderQuiz(); break;
    case 'goals': renderGoals(); break;
    case 'analytics': renderAnalytics(); break;
    case 'wellbeing': renderWellbeing(); break;
    case 'settings': renderSettings(); break;
    case 'panic': renderPanicPage(); break;
  }
}
