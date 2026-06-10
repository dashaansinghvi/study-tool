/* ======================================================
   LUMINA — MAIN APP INITIALIZER
   js/app.js
====================================================== */

// Initialize app on DOM ready
document.addEventListener('DOMContentLoaded', function() {
  // Check for test/reset flag in URL
  if (window.location.hash === '#reset') {
    localStorage.clear();
    window.location.hash = '';
    window.location.reload();
    return;
  }

  // Load persisted state
  LuminaState.load();

  // Apply visual theme
  applyThemeSetting(LuminaState.settings.theme || 'dark');

  // Determine if user has completed onboarding
  if (LuminaState.user && LuminaState.user.onboardingComplete) {
    // Skip onboarding
    document.getElementById('onboarding-overlay').classList.remove('active');
    document.getElementById('app').classList.remove('hidden');
    initApp();

    // Check if daily check-in is needed
    setTimeout(() => {
      const todayLog = LuminaState.getTodayWellbeing();
      if (!todayLog) {
        openModal('checkin-modal');
      }
    }, 800);
  } else {
    // Show onboarding
    document.getElementById('onboarding-overlay').classList.add('active');
    updateProgressBar();
  }
});

function initApp() {
  // Set up nav active state based on saved page
  const page = LuminaState.currentPage || 'dashboard';
  navigate(page);

  // Add global keyboard shortcuts
  document.addEventListener('keydown', handleGlobalShortcuts);

  // Add drag-and-drop support for file uploads anywhere
  document.addEventListener('dragover', (e) => e.preventDefault());
  document.addEventListener('drop', handleGlobalDrop);
}

function handleGlobalShortcuts(e) {
  // Cmd/Ctrl + K: Open upload modal
  if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
    e.preventDefault();
    openUploadModal();
  }
  // Escape: Close any open modal
  if (e.key === 'Escape') {
    document.querySelectorAll('.modal-overlay:not(.hidden)').forEach(m => {
      m.classList.add('hidden');
    });
  }
  // Cmd/Ctrl + P: Panic mode
  if ((e.metaKey || e.ctrlKey) && e.key === 'p' && !e.shiftKey) {
    // Don't intercept Ctrl+P for printing
  }
}

function handleGlobalDrop(e) {
  e.preventDefault();
  const files = e.dataTransfer.files;
  if (files.length > 0) {
    openUploadModal();
    setTimeout(() => {
      // Switch to PDF tab and trigger file
      switchUploadTab('pdf', document.getElementById('utab-pdf'));
      const event = { target: { files } };
      handleFileUpload(event);
    }, 200);
  }
}

// Smooth page title updates
function updatePageTitle(pageName) {
  const titles = {
    dashboard: 'Home — Lumina',
    'study-hub': 'Study Hub — Lumina',
    'ai-coach': 'AI Coach — Lumina',
    quiz: 'Quiz — Lumina',
    goals: 'Goals — Lumina',
    analytics: 'Analytics — Lumina',
    wellbeing: 'Wellbeing — Lumina',
    settings: 'Settings — Lumina',
    panic: 'Panic Mode — Lumina',
  };
  document.title = titles[pageName] || 'Lumina';
}

// Override navigate to also update title
const _navigate = navigate;
window.navigate = function(page) {
  _navigate(page);
  updatePageTitle(page);
};
