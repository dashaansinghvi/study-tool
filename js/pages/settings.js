/* ======================================================
   LUMINA — SETTINGS PAGE
   js/pages/settings.js
====================================================== */

function renderSettings() {
  const el = document.getElementById('page-settings');
  const user = LuminaState.user || {};
  const settings = LuminaState.settings;

  el.innerHTML = `
    <div class="page-header">
      <h1>Settings</h1>
      <p>Manage your profile, API key, and app preferences</p>
    </div>

    <div class="settings-layout">

      <!-- Profile -->
      <div class="settings-section">
        <div class="settings-section-header">Profile</div>
        <div class="settings-item">
          <div class="settings-item-info">
            <div class="settings-item-label">Name</div>
            <div class="settings-item-desc">How Lumina addresses you</div>
          </div>
          <div style="display:flex;gap:8px;align-items:center;">
            <input class="form-input" id="settings-name" type="text" value="${escapeHtml(user.name || '')}" style="width:200px;" />
          </div>
        </div>
        <div class="settings-item">
          <div class="settings-item-info">
            <div class="settings-item-label">Academic Goal</div>
            <div class="settings-item-desc">Your main objective right now</div>
          </div>
          <input class="form-input" id="settings-goal" type="text" value="${escapeHtml(user.goal || '')}" style="width:240px;" />
        </div>
        <div class="settings-item">
          <div class="settings-item-info">
            <div class="settings-item-label">Subjects I enjoy</div>
          </div>
          <input class="form-input" id="settings-enjoy" type="text" value="${escapeHtml(user.enjoy || '')}" style="width:200px;" placeholder="e.g. Maths, History..." />
        </div>
        <div class="settings-item">
          <div class="settings-item-info">
            <div class="settings-item-label">Subjects I struggle with</div>
          </div>
          <input class="form-input" id="settings-struggle" type="text" value="${escapeHtml(user.struggle || '')}" style="width:200px;" placeholder="e.g. Chemistry..." />
        </div>
        <div class="settings-item" style="border-bottom:none;">
          <div></div>
          <button class="btn btn-primary btn-sm" onclick="saveProfileSettings()">Save Profile</button>
        </div>
      </div>

      <!-- Interests -->
      <div class="settings-section">
        <div class="settings-section-header">Interests</div>
        <div class="settings-item">
          <div class="settings-item-info">
            <div class="settings-item-label">Personal Interests</div>
            <div class="settings-item-desc">Comma-separated topics you enjoy (used for personalized explanations)</div>
          </div>
          <input class="form-input" id="settings-interests" type="text" value="${escapeHtml(user.interests?.join(', ') || '')}" style="width:280px;" placeholder="e.g. Football, Chess, RPGs" />
        </div>
        <div class="settings-item" style="border-bottom:none;">
          <div></div>
          <button class="btn btn-primary btn-sm" onclick="saveInterestsInput()">Save Interests</button>
        </div>
      </div>

      <!-- AI / API -->
      <div class="settings-section">
        <div class="settings-section-header">AI & Display Settings</div>
        <div class="settings-item">
          <div class="settings-item-info">
            <div class="settings-item-label">App Theme</div>
            <div class="settings-item-desc">Choose your preferred visual design theme</div>
          </div>
          <select class="form-input" id="settings-theme" style="width:220px;" onchange="applyThemeSetting(this.value)">
            <option value="dark" ${settings.theme === 'dark' ? 'selected' : ''}>Obsidian Grid (Dark)</option>
            <option value="light" ${settings.theme === 'light' ? 'selected' : ''}>Tan Editorial (Light)</option>
          </select>
        </div>
        <div class="settings-item">
          <div class="settings-item-info">
            <div class="settings-item-label">AI Model</div>
            <div class="settings-item-desc">Flash is faster; Pro is more thorough</div>
          </div>
          <select class="form-input" id="settings-model" style="width:220px;">
            <option value="gemini-2.0-flash" ${settings.model === 'gemini-2.0-flash' ? 'selected' : ''}>Gemini 2.0 Flash (Recommended)</option>
            <option value="gemini-1.5-flash" ${settings.model === 'gemini-1.5-flash' ? 'selected' : ''}>Gemini 1.5 Flash</option>
            <option value="gemini-1.5-pro" ${settings.model === 'gemini-1.5-pro' ? 'selected' : ''}>Gemini 1.5 Pro</option>
          </select>
        </div>
        <div class="settings-item" style="flex-direction:column;align-items:stretch;gap:12px;">
          <details style="font-size:0.85rem;color:var(--text-secondary);width:100%;">
            <summary style="cursor:pointer;font-weight:600;color:var(--text-primary);">Advanced API Settings (Optional)</summary>
            <div style="margin-top:12px;display:flex;flex-direction:column;gap:10px;">
              <p style="font-size:0.78rem;color:var(--text-muted);">By default, Lumina uses a shared/built-in key and local failover. You can override it with your own key here:</p>
              <div style="display:flex;gap:8px;align-items:center;width:100%;">
                <input class="form-input" id="settings-apikey" type="password" value="${escapeHtml(settings.apiKey || '')}" placeholder="AIza..." autocomplete="off" style="flex:1;" />
                <button class="btn btn-ghost btn-sm" onclick="testApiKey()">Test Key</button>
              </div>
            </div>
          </details>
        </div>
        <div class="settings-item" style="border-bottom:none;">
          <div></div>
          <button class="btn btn-primary btn-sm" onclick="saveAISettings()">Save AI Settings</button>
        </div>
      </div>

      <!-- Data -->
      <div class="settings-section">
        <div class="settings-section-header">Data & Privacy</div>
        <div class="settings-item">
          <div class="settings-item-info">
            <div class="settings-item-label">Export your data</div>
            <div class="settings-item-desc">Download all your materials, goals, and logs as JSON</div>
          </div>
          <button class="btn btn-secondary btn-sm" onclick="exportData()">Export JSON</button>
        </div>
        <div class="settings-item">
          <div class="settings-item-info">
            <div class="settings-item-label">Clear all study materials</div>
            <div class="settings-item-desc">Remove all uploaded materials</div>
          </div>
          <button class="btn btn-ghost btn-sm" style="color:var(--brand-coral);" onclick="clearMaterials()">Clear Materials</button>
        </div>
        <div class="settings-item" style="border-bottom:none;">
          <div class="settings-item-info">
            <div class="settings-item-label" style="color:var(--brand-coral);">Reset everything</div>
            <div class="settings-item-desc">Delete all data and start over. Cannot be undone.</div>
          </div>
          <button class="btn btn-ghost btn-sm" style="color:var(--brand-coral);" onclick="resetApp()">Reset App</button>
        </div>
      </div>

      <!-- About -->
      <div class="settings-section">
        <div class="settings-section-header">About Lumina</div>
        <div style="padding:16px 20px;font-size:0.85rem;color:var(--text-secondary);line-height:1.7;">
          <strong style="color:var(--text-primary);">Lumina v1.0</strong> — AI-Powered Personalized Learning & Wellbeing App<br>
          Built with Google Gemini AI.<br><br>
          <strong>Privacy:</strong> Your data is stored entirely in your browser's local storage. No data is ever sent to any external server except Google's AI API (for AI features).<br><br>
          <strong>Disclaimer:</strong> Lumina is an educational tool and is not a substitute for professional mental health care. If you are in crisis, please contact a mental health professional or crisis helpline.
        </div>
      </div>
    </div>
  `;
}

function saveInterestsInput() {
  const val = document.getElementById('settings-interests').value.trim();
  const interests = val ? val.split(',').map(i => i.trim()).filter(Boolean) : [];
  if (!LuminaState.user) LuminaState.user = {};
  LuminaState.user.interests = interests;
  LuminaState.save();
  showToast('Interests saved!', 'success');
}

function saveProfileSettings() {
  const name = document.getElementById('settings-name').value.trim();
  const goal = document.getElementById('settings-goal').value.trim();
  const enjoy = document.getElementById('settings-enjoy').value.trim();
  const struggle = document.getElementById('settings-struggle').value.trim();

  if (!name) { showToast('Name cannot be empty', 'warning'); return; }

  LuminaState.user = { ...LuminaState.user, name, goal, enjoy, struggle };
  LuminaState.save();
  showToast('Profile saved!', 'success');
}

async function testApiKey() {
  const key = document.getElementById('settings-apikey').value.trim();
  if (!key) { showToast('Enter an API key first', 'warning'); return; }

  showToast('Testing API key...', 'info', 2000);
  const oldKey = LuminaState.settings.apiKey;
  LuminaState.settings.apiKey = key;

  const result = await GeminiAI.generate('Say "API key valid!" in exactly those words.', null, 0);
  LuminaState.settings.apiKey = oldKey;

  if (result && result.toLowerCase().includes('valid')) {
    showToast('API key is working!', 'success');
  } else if (result !== null) {
    showToast('Got a response but unexpected format. Key may work.', 'warning');
  } else {
    showToast('API key failed. Check it and try again.', 'error', 5000);
  }
}

function saveAISettings() {
  const apiKey = document.getElementById('settings-apikey').value.trim();
  const model = document.getElementById('settings-model').value;
  const theme = document.getElementById('settings-theme').value;
  LuminaState.settings.apiKey = apiKey;
  LuminaState.settings.model = model;
  LuminaState.settings.theme = theme;
  LuminaState.save();
  applyThemeSetting(theme);
  showToast('AI and display settings saved!', 'success');
}

function exportData() {
  const data = {
    user: LuminaState.user,
    materials: LuminaState.materials,
    goals: LuminaState.goals,
    wellbeingLogs: LuminaState.wellbeingLogs,
    quizHistory: LuminaState.quizHistory,
    exportedAt: new Date().toISOString(),
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `lumina-data-${new Date().toISOString().split('T')[0]}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('Data exported!', 'success');
}

function clearMaterials() {
  if (!confirm('Delete all study materials? This cannot be undone.')) return;
  LuminaState.materials = [];
  LuminaState.save();
  showToast('All materials deleted', 'info');
  renderSettings();
}

function resetApp() {
  if (!confirm('This will delete ALL your data including goals, materials, wellbeing logs, and your profile. Are you absolutely sure?')) return;
  if (!confirm('Last warning: This cannot be undone. Proceed?')) return;
  localStorage.clear();
  window.location.reload();
}
