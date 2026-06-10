/* ======================================================
   LUMINA — ONBOARDING FLOW
   js/onboarding.js
====================================================== */

let currentOnboardingStep = 1;
const TOTAL_STEPS = 4;
const selectedInterests = new Set();

function updateProgressBar() {
  const pct = ((currentOnboardingStep - 1) / (TOTAL_STEPS - 1)) * 100;
  document.getElementById('ob-progress-fill').style.width = pct + '%';
}

function nextStep(from) {
  if (from === 2) {
    const name = document.getElementById('ob-name').value.trim();
    if (!name) { showToast('Please enter your name to continue', 'warning'); return; }
  }
  if (from < TOTAL_STEPS) {
    document.getElementById(`ob-step-${from}`).classList.remove('active');
    document.getElementById(`ob-step-${from + 1}`).classList.add('active');
    currentOnboardingStep = from + 1;
    updateProgressBar();
  }
}

function prevStep(from) {
  if (from > 1) {
    document.getElementById(`ob-step-${from}`).classList.remove('active');
    document.getElementById(`ob-step-${from - 1}`).classList.add('active');
    currentOnboardingStep = from - 1;
    updateProgressBar();
  }
}

function selectChip(el, group) {
  // Single-select within a group
  const parent = el.closest('.chip-group');
  parent.querySelectorAll('.chip').forEach(c => c.classList.remove('selected'));
  el.classList.add('selected');
  el.dataset.group = group;
}

function toggleInterest(el) {
  el.classList.toggle('selected');
  const interest = el.textContent.trim();
  if (el.classList.contains('selected')) {
    selectedInterests.add(interest);
  } else {
    selectedInterests.delete(interest);
  }
}

function toggleApiKeyVisibility() {
  const input = document.getElementById('ob-apikey');
  const btn = document.getElementById('toggle-apikey-btn');
  if (input && input.type === 'password') {
    input.type = 'text';
    btn.textContent = 'Hide';
  } else if (input) {
    input.type = 'password';
    btn.textContent = 'Show';
  }
}

function getSelectedChip(group) {
  const el = document.querySelector(`[data-group="${group}"].selected`);
  return el ? el.textContent.trim() : '';
}

function finishOnboarding() {
  const name = document.getElementById('ob-name').value.trim();
  const goal = document.getElementById('ob-goal').value.trim();

  if (!name) { showToast('Please go back and enter your name', 'warning'); return; }

  const stage = getSelectedChip('stage');
  const studyStyle = getSelectedChip('style');
  const explanationStyle = getSelectedChip('explanation');
  const enjoy = document.getElementById('ob-enjoy')?.value?.trim() || '';
  const struggle = document.getElementById('ob-struggle')?.value?.trim() || '';

  // Build user profile
  LuminaState.user = {
    name,
    goal,
    stage,
    studyStyle,
    explanationStyle,
    enjoy,
    struggle,
    interests: Array.from(selectedInterests),
    createdAt: new Date().toISOString(),
    onboardingComplete: true,
  };

  LuminaState.save();

  // Add demo/seed data for a richer first experience
  seedDemoData();

  // Animate transition
  const overlay = document.getElementById('onboarding-overlay');
  overlay.style.opacity = '0';
  overlay.style.transition = 'opacity 0.5s ease';
  setTimeout(() => {
    overlay.classList.remove('active');
    document.getElementById('app').classList.remove('hidden');
    // Trigger post-launch
    afterLaunch();
  }, 500);
}

function seedDemoData() {
  // Only seed if no data exists
  if (LuminaState.materials.length > 0) return;

  // Seed a sample material
  LuminaState.addMaterial({
    title: 'Introduction to Supply & Demand',
    content: `Supply and demand is one of the most fundamental concepts in economics. It describes the relationship between the availability of a product (supply) and the desire for that product (demand).

The Law of Demand states that as the price of a good increases, the quantity demanded decreases, all else being equal. This creates a downward-sloping demand curve.

The Law of Supply states that as the price of a good increases, the quantity supplied increases, all else being equal. This creates an upward-sloping supply curve.

Market Equilibrium occurs where the supply curve and demand curve intersect — the point at which the quantity supplied equals the quantity demanded.

Key Factors that Shift Demand:
- Income changes
- Price of related goods (substitutes and complements)
- Consumer preferences
- Expectations about future prices
- Number of buyers

Key Factors that Shift Supply:
- Input costs (wages, raw materials)
- Technology improvements
- Government taxes or subsidies
- Number of producers
- Expectations about future prices

Price Elasticity of Demand measures how responsive demand is to price changes. If a 10% price increase leads to a 20% fall in demand, elasticity = 2 (elastic).`,
    subject: 'Economics',
  });

  // Seed a goal
  LuminaState.addGoal({
    title: 'Complete Economics Chapter 1',
    description: 'Finish reading and understanding supply & demand fundamentals',
    deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    subject: 'Economics',
    targetHours: 5,
  });

  // Seed wellbeing log
  const log = {
    id: generateId(),
    date: new Date().toISOString(),
    energy: 6,
    stress: 4,
    motivation: 7,
    note: 'Starting fresh with Lumina!',
    studyMinutes: 0,
  };
  LuminaState.wellbeingLogs.push(log);
  LuminaState.save();
}

function afterLaunch() {
  // Initialize the app
  initApp();

  // Show check-in modal if not done today (but only after a brief delay)
  setTimeout(() => {
    const todayLog = LuminaState.getTodayWellbeing();
    if (!todayLog || !todayLog.energy) {
      openModal('checkin-modal');
    }
  }, 1200);
}
