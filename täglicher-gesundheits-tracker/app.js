// app.js

const USERNAME_STORAGE_KEY = 'gt_username';

function loadStoredUsername() {
    try {
        return localStorage.getItem(USERNAME_STORAGE_KEY);
    } catch {
        return null;
    }
}
function persistUsername(name) {
    try {
        if (name) {
            localStorage.setItem(USERNAME_STORAGE_KEY, name);
        } else {
            localStorage.removeItem(USERNAME_STORAGE_KEY);
        }
    } catch {
        // ignore storage issues
    }
}

let allEntries = [];
let editingEntryId = null;
let currentUsername = loadStoredUsername(); // persistiert zwischen Reloads

// ===== UI / Navigation =====
function showPage(pageId) {
    const pages = document.querySelectorAll('.page');
    pages.forEach(p => p.style.display = 'none');
    const sel = document.getElementById(pageId);
    if (sel) sel.style.display = 'block';
    document.querySelectorAll('.nav-link').forEach(link => {
        link.classList.toggle('active', link.dataset.page === pageId);
    });
    if (pageId === 'statistics') loadStatistics();
}

function switchToRegister() {
    document.getElementById('loginPage').classList.add('hidden');
    document.getElementById('registerPage').classList.remove('hidden');
}
function switchToLogin() {
    document.getElementById('registerPage').classList.add('hidden');
    document.getElementById('loginPage').classList.remove('hidden');
}

function showAuth() {
    document.getElementById('authPages').classList.remove('hidden');
    document.getElementById('appPages').classList.add('hidden');
    document.getElementById('loginPage').classList.remove('hidden');
    document.getElementById('registerPage').classList.add('hidden');
}
function showApp() {
    document.getElementById('authPages').classList.add('hidden');
    document.getElementById('appPages').classList.remove('hidden');
    const nameEl = document.getElementById('username-display');
    if (nameEl) nameEl.textContent = 'Hallo, ' + (currentUsername || 'Benutzer') + '!';
    loadEntries();
}

// ===== ENTRIES =====
async function loadEntries() {
    allEntries = await getEntries() || [];
    displayEntries();
    displayTodaySummary();
}

function displayEntries() {
    const entriesList = document.getElementById('entriesList');
    if (!entriesList) return;
    entriesList.innerHTML = '';
    if (!allEntries || allEntries.length === 0) {
        entriesList.innerHTML = '<li style="text-align:center;color:#999;padding:20px;">Noch keine Einträge vorhanden.</li>';
        return;
    }
    const sorted = [...allEntries].sort((a,b)=> new Date(b.date) - new Date(a.date));
    sorted.forEach(entry => {
        const li = document.createElement('li');
        const entryDate = entry.date ? new Date(entry.date).toLocaleDateString('de-DE') : 'Datum unbekannt';
        li.innerHTML = `
            <strong>Datum: ${entryDate}</strong>
            <p>Schritte: ${entry.steps || 0}</p>
            <p>Wasser: ${entry.water || 0} ml</p>
            <p>Schlaf: ${entry.sleep || 0} Stunden</p>
            <p>Stimmung: ${entry.mood || 'Nicht angegeben'}</p>
            <div class="entry-actions">
                <button class="btn-edit" type="button" data-id="${entry.id}">Bearbeiten</button>
                <button class="btn-delete" type="button" data-id="${entry.id}">Löschen</button>
            </div>
        `;
        entriesList.appendChild(li);
    });

    // Delegierte Listener für Bearbeiten/Löschen
    entriesList.querySelectorAll('.btn-edit').forEach(btn => {
        btn.addEventListener('click', (e) => startEditEntry(e.currentTarget.dataset.id));
    });
    entriesList.querySelectorAll('.btn-delete').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            const id = e.currentTarget.dataset.id;
            if (!confirm('Möchtest du diesen Eintrag wirklich löschen?')) return;
            const ok = await deleteEntry(id);
            if (ok) loadEntries();
            else alert('Fehler beim Löschen des Eintrags!');
        });
    });
}

function displayTodaySummary() {
    const today = new Date().toISOString().split('T')[0];
    const todayEntry = allEntries.find(e => e.date === today);
    const summaryDiv = document.getElementById('todaySummary');
    if (!summaryDiv) return;
    if (!todayEntry) {
        summaryDiv.innerHTML = '<p style="color:#999;">Noch keine Daten für heute erfasst.</p>';
        return;
    }
    summaryDiv.innerHTML = `
        <div class="summary-item"><strong>Schritte:</strong> ${todayEntry.steps || 0}</div>
        <div class="summary-item"><strong>Wasser:</strong> ${todayEntry.water || 0} ml</div>
        <div class="summary-item"><strong>Schlaf:</strong> ${todayEntry.sleep || 0} Stunden</div>
        <div class="summary-item"><strong>Stimmung:</strong> ${todayEntry.mood || 'Nicht angegeben'}</div>
    `;
}

function startEditEntry(id) {
    const entry = allEntries.find(e => e.id === id);
    if (!entry) return;
    const s = document.getElementById('steps');
    const w = document.getElementById('water');
    const sl = document.getElementById('sleep');
    const m = document.getElementById('mood');
    if (s) s.value = entry.steps || '';
    if (w) w.value = entry.water || '';
    if (sl) sl.value = entry.sleep || '';
    if (m) m.value = entry.mood || '';
    editingEntryId = id;
    showPage('dashboard');
}

// ===== FORM HANDLER =====
document.addEventListener('DOMContentLoaded', () => {
    // Register form
    const regForm = document.getElementById('registerForm');
    if (regForm) {
        regForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const username = (document.getElementById('register-username')||{}).value?.trim();
            const password = (document.getElementById('register-password')||{}).value?.trim();
            const confirmPassword = (document.getElementById('register-password-confirm')||{}).value?.trim();
            const errorMsg = document.getElementById('registerError');
            const successMsg = document.getElementById('registerSuccess');
            if (errorMsg) errorMsg.textContent = '';
            if (successMsg) successMsg.textContent = '';
            if (!username || !password || !confirmPassword) { if (errorMsg) errorMsg.textContent = 'Alle Felder erforderlich!'; return; }
            if (password.length < 3) { if (errorMsg) errorMsg.textContent = 'Passwort muss mindestens 3 Zeichen lang sein!'; return; }
            if (password !== confirmPassword) { if (errorMsg) errorMsg.textContent = 'Passwörter stimmen nicht überein!'; return; }
            const result = await register(username, password);
            if (result.success) {
                if (successMsg) successMsg.textContent = result.message;
                regForm.reset();
                setTimeout(() => { switchToLogin(); if (successMsg) successMsg.textContent = ''; }, 1500);
            } else {
                if (errorMsg) errorMsg.textContent = result.message;
            }
        });
    }

    // Login form
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const username = (document.getElementById('login-username')||{}).value?.trim();
            const password = (document.getElementById('login-password')||{}).value?.trim();
            const errorMsg = document.getElementById('loginError');
            if (errorMsg) errorMsg.textContent = '';
            if (!username || !password) { if (errorMsg) errorMsg.textContent = 'Benutzername und Passwort erforderlich!'; return; }
            const result = await login(username, password);
            if (result.success) {
                currentUsername = username;
                persistUsername(username);
                showApp();
            } else {
                if (errorMsg) errorMsg.textContent = result.message;
            }
        });
    }

    // Logout
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            if (!confirm('Wirklich abmelden?')) return;
            logout();
            currentUsername = null;
            persistUsername(null);
            showAuth();
        });
    }

    // Health form
    const healthForm = document.getElementById('healthForm');
    if (healthForm) {
        healthForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const steps = parseInt((document.getElementById('steps')||{}).value, 10);
            const water = parseInt((document.getElementById('water')||{}).value, 10);
            const sleep = parseFloat((document.getElementById('sleep')||{}).value);
            const mood = (document.getElementById('mood')||{}).value;
            if (!steps || !water || !sleep || !mood) { alert('Bitte alle Felder ausfüllen!'); return; }
            const data = {
                steps, water, sleep, mood,
                date: new Date().toISOString().split('T')[0],
                username: currentUsername || ''
            };
            let success = false;
            if (editingEntryId) {
                success = await updateEntry(editingEntryId, data) !== null;
                editingEntryId = null;
            } else {
                success = await createEntry(data) !== null;
            }
            if (success) {
                healthForm.reset();
                loadEntries();
            } else {
                alert('Fehler beim Speichern!');
            }
        });
    }
});

// ===== STATISTICS =====
function loadStatistics() {
    const statSteps = document.getElementById('stat-steps');
    const statWater = document.getElementById('stat-water');
    const statSleep = document.getElementById('stat-sleep');
    const statMood = document.getElementById('stat-mood');
    if (!allEntries || allEntries.length === 0) {
        if (statSteps) statSteps.textContent = '--';
        if (statWater) statWater.textContent = '--';
        if (statSleep) statSleep.textContent = '--';
        if (statMood) statMood.textContent = '--';
        return;
    }
    const avgSteps = Math.round(allEntries.reduce((s,e)=>s+(e.steps||0),0)/allEntries.length);
    const avgWater = Math.round(allEntries.reduce((s,e)=>s+(e.water||0),0)/allEntries.length);
    const avgSleep = (allEntries.reduce((s,e)=>s+(e.sleep||0),0)/allEntries.length).toFixed(1);
    const moodCounts = {};
    allEntries.forEach(e => { if (e.mood) moodCounts[e.mood] = (moodCounts[e.mood]||0)+1; });
    const mostCommonMood = Object.keys(moodCounts).length ? Object.keys(moodCounts).reduce((a,b)=> moodCounts[a]>moodCounts[b]?a:b) : 'N/A';
    if (statSteps) statSteps.textContent = avgSteps;
    if (statWater) statWater.textContent = avgWater + ' ml';
    if (statSleep) statSleep.textContent = avgSleep + ' h';
    if (statMood) statMood.textContent = mostCommonMood;
    displayDetailedStats();
}

function displayDetailedStats() {
    const tbody = document.querySelector('#statsTableBody tbody');
    if (!tbody) return;
    if (!allEntries || allEntries.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5">Keine Daten vorhanden.</td></tr>';
        return;
    }
    const sorted = [...allEntries].sort((a,b)=> new Date(b.date) - new Date(a.date)).slice(0,7);
    tbody.innerHTML = '';
    sorted.forEach(entry => {
        const date = entry.date ? new Date(entry.date).toLocaleDateString('de-DE') : '--';
        tbody.innerHTML += `
            <tr>
                <td>${date}</td>
                <td>${entry.steps || '--'}</td>
                <td>${entry.water || '--'} ml</td>
                <td>${entry.sleep || '--'} h</td>
                <td>${entry.mood || '--'}</td>
            </tr>
        `;
    });
}

// INIT: restore session if token + username vorhanden
window.addEventListener('load', () => {
    if (authToken && currentUsername) {
        showApp();
    } else {
        showAuth();
    }
});