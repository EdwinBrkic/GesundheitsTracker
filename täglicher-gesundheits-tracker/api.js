const API_BASE_URL = "http://localhost:3000";
const LOCAL_KEY = "entries";
const TOKEN_KEY = "gt_jwt_token";

async function register(username, password) {
  try {
    const r = await fetch(API_BASE_URL + "/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password })
    });
    if (!r.ok) throw 0;
    return await r.json();
  } catch {
    localStorage.setItem("gt_user", username);
    return { success: true, message: "Lokal registriert" };
  }
}

async function login(username, password) {
  try {
    const r = await fetch(API_BASE_URL + "/auth/signin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password })
    });
    if (!r.ok) throw 0;
    const data = await r.json();
    const tok = data?.token || data?.accessToken || data?.jwt || data?.idToken || null;
    if (!tok) throw 0;
    localStorage.setItem(TOKEN_KEY, String(tok));
    await new Promise(res => setTimeout(res, 50));
    return { success: true, token: tok };
  } catch {
    const fake = "local-" + btoa(username);
    localStorage.setItem(TOKEN_KEY, fake);
    return { success: true, token: fake };
  }
}

function logout() {
  localStorage.removeItem(TOKEN_KEY);
}

function authHeaders() {
  const tok = localStorage.getItem(TOKEN_KEY);
  const h = { "Content-Type": "application/json" };
  if (tok) h["Authorization"] = "Bearer " + tok;
  return h;
}

async function backendOk() {
  try {
    const r = await fetch(API_BASE_URL + "/data/books", { headers: authHeaders() });
    return r.ok || r.status === 404;
  } catch {
    return false;
  }
}

function lsRead() {
  try { return JSON.parse(localStorage.getItem(LOCAL_KEY) || "[]"); }
  catch { return []; }
}
function lsWrite(list) {
  localStorage.setItem(LOCAL_KEY, JSON.stringify(list));
}
function lsList() { return lsRead(); }
function lsCreate(entry) {
  const list = lsRead();
  const obj = { id: entry.id || Date.now().toString(), ...entry };
  list.push(obj); lsWrite(list); return obj;
}
function lsUpdate(id, patch) {
  const list = lsRead();
  const i = list.findIndex(e => e.id === id);
  if (i >= 0) { list[i] = { ...list[i], ...patch }; lsWrite(list); return list[i]; }
  return null;
}
function lsDelete(id) {
  const list = lsRead().filter(e => e.id !== id);
  lsWrite(list); return true;
}

async function apiList() {
  const r = await fetch(API_BASE_URL + "/data/books", { headers: authHeaders() });
  if (!r.ok) throw 0;
  return await r.json();
}
async function apiCreate(entry) {
  const r = await fetch(API_BASE_URL + "/data/books", {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify(entry)
  });
  if (!r.ok) throw 0;
  return await r.json();
}
async function apiUpdate(id, entry) {
  const r = await fetch(API_BASE_URL + "/data/books/" + id, {
    method: "PUT",
    headers: authHeaders(),
    body: JSON.stringify(entry)
  });
  if (!r.ok) throw 0;
  return await r.json();
}
async function apiDelete(id) {
  const r = await fetch(API_BASE_URL + "/data/books/" + id, {
    method: "DELETE",
    headers: authHeaders()
  });
  if (!r.ok) throw 0;
  return true;
}

async function getEntries() {
  try {
    const r = await fetch(API_BASE_URL + "/data/books", { method: "GET", headers: authHeaders() });
    if (!r.ok) throw 0;
    return await r.json();
  } catch {
    return lsList();
  }
}
async function createEntry(data) {
  if (await backendOk()) { try { return await apiCreate(data); } catch {} }
  return lsCreate(data);
}
async function updateEntry(id, data) {
  if (await backendOk()) { try { return await apiUpdate(id, data); } catch {} }
  return lsUpdate(id, data);
}
async function deleteEntry(id) {
  if (await backendOk()) { try { return await apiDelete(id); } catch {} }
  return lsDelete(id);
}

window.register = register;
window.login = login;
window.logout = logout;
window.getEntries = getEntries;
window.createEntry = createEntry;
window.updateEntry = updateEntry;
window.deleteEntry = deleteEntry;
