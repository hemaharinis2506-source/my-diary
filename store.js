// Data layer. Uses Firebase (Google sign-in + Firestore) when config.js is filled in.
// Add ?demo to the address to try the diary with data kept only in this browser.
import { firebaseConfig } from "./config.js";

const FB = "https://www.gstatic.com/firebasejs/13.4.0/";
const demo = new URLSearchParams(location.search).has("demo");
export const configured = !!firebaseConfig.apiKey;
export const mode = demo ? "demo" : configured ? "firebase" : "none";

let fb = null;      // loaded firebase modules
let auth, fs, uid = null;

export async function init(onUser) {
  if (mode === "demo") {
    const u = JSON.parse(localStorage.getItem("demo-user") || "null");
    uid = u?.uid || null;
    setTimeout(() => onUser(u), 0);
    return;
  }
  if (mode !== "firebase") { onUser(null); return; }
  const [app, a, f] = await Promise.all([
    import(FB + "firebase-app.js"),
    import(FB + "firebase-auth.js"),
    import(FB + "firebase-firestore.js")
  ]);
  fb = { ...a, ...f };
  const appInst = app.initializeApp(firebaseConfig);
  auth = a.getAuth(appInst);
  try {
    // Keeps a copy on the device, so writing works offline and syncs when back online.
    fs = f.initializeFirestore(appInst, {
      localCache: f.persistentLocalCache({ tabManager: f.persistentMultipleTabManager() })
    });
  } catch { fs = f.getFirestore(appInst); }
  try { await a.getRedirectResult(auth); } catch (e) { console.warn(e); }
  a.onAuthStateChanged(auth, user => {
    uid = user?.uid || null;
    onUser(user ? { uid: user.uid, name: user.displayName || "", email: user.email || "", photo: user.photoURL || "" } : null);
  });
}

export async function signIn() {
  if (mode === "demo") {
    const u = { uid: "demo", name: "Demo Friend", email: "" };
    localStorage.setItem("demo-user", JSON.stringify(u));
    location.reload();
    return;
  }
  const provider = new fb.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  try {
    await fb.signInWithPopup(auth, provider);
  } catch (e) {
    const code = e.code || "";
    if (/popup-blocked|operation-not-supported/.test(code)) await fb.signInWithRedirect(auth, provider);
    else if (!/popup-closed-by-user|cancelled-popup-request/.test(code)) throw e;
  }
}

export async function signOut() {
  if (mode === "demo") { localStorage.removeItem("demo-user"); location.reload(); return; }
  await fb.signOut(auth);
}

// ---------- demo helpers ----------
const dk = k => "demo-" + uid + "-" + k;
const dget = (k, d) => { try { return JSON.parse(localStorage.getItem(dk(k))) ?? d; } catch { return d; } };
const dset = (k, v) => localStorage.setItem(dk(k), JSON.stringify(v));
let demoWatch = null;

// ---------- settings ----------
export async function loadSettings() {
  if (mode === "demo") return dget("settings", null);
  const s = await fb.getDoc(fb.doc(fs, "users", uid));
  return s.exists() ? s.data() : null;
}
export async function saveSettings(data) {
  if (mode === "demo") { dset("settings", { ...dget("settings", {}), ...data }); return; }
  await fb.setDoc(fb.doc(fs, "users", uid), data, { merge: true });
}

// ---------- entries ----------
export function watchEntries(cb, onErr) {
  if (mode === "demo") {
    demoWatch = cb;
    setTimeout(() => cb(Object.values(dget("entries", {}))), 0);
    return () => { demoWatch = null; };
  }
  return fb.onSnapshot(fb.collection(fs, "users", uid, "entries"),
    snap => cb(snap.docs.map(d => ({ ...d.data(), id: d.id })), snap.metadata),
    err => onErr && onErr(err));
}
export async function saveEntry(e) {
  if (mode === "demo") {
    const all = dget("entries", {}); all[e.id] = e; dset("entries", all);
    demoWatch && demoWatch(Object.values(all)); return;
  }
  const { id, ...rest } = e;
  await fb.setDoc(fb.doc(fs, "users", uid, "entries", id), rest);
}
export async function deleteEntry(id) {
  if (mode === "demo") {
    const all = dget("entries", {}); delete all[id]; dset("entries", all);
    demoWatch && demoWatch(Object.values(all)); return;
  }
  await fb.deleteDoc(fb.doc(fs, "users", uid, "entries", id));
}

// ---------- photos (compressed JPEG kept as text, one document each) ----------
const photoCache = new Map();
export async function savePhoto(id, dataUrl, entryId) {
  photoCache.set(id, dataUrl);
  if (mode === "demo") {
    try { localStorage.setItem(dk("photo-" + id), dataUrl); } catch { /* demo storage full */ }
    return;
  }
  await fb.setDoc(fb.doc(fs, "users", uid, "photos", id), { data: dataUrl, entryId, created: Date.now() });
}
export async function getPhoto(id) {
  if (photoCache.has(id)) return photoCache.get(id);
  let data = null;
  if (mode === "demo") data = localStorage.getItem(dk("photo-" + id));
  else {
    const s = await fb.getDoc(fb.doc(fs, "users", uid, "photos", id));
    data = s.exists() ? s.data().data : null;
  }
  if (data) photoCache.set(id, data);
  return data;
}
export async function deletePhoto(id) {
  photoCache.delete(id);
  if (mode === "demo") { localStorage.removeItem(dk("photo-" + id)); return; }
  await fb.deleteDoc(fb.doc(fs, "users", uid, "photos", id));
}
