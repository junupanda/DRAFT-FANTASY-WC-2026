import {
  doc, collection, setDoc, getDoc, getDocs, addDoc,
  onSnapshot, updateDoc, query, where, deleteDoc,
  serverTimestamp
} from "firebase/firestore";
import { signInAnonymously, onAuthStateChanged } from "firebase/auth";
import { db, auth } from "./firebase";

// ── AUTH ──────────────────────────────────────────────────────────────────
export function initAuth(onReady) {
  signInAnonymously(auth).catch(console.error);
  return onAuthStateChanged(auth, user => {
    if (user) onReady(user.uid);
  });
}

// ── LEAGUES ───────────────────────────────────────────────────────────────
export async function svc_createLeague(leagueData) {
  await setDoc(doc(db, "leagues", leagueData.id), {
    ...leagueData, createdAt: serverTimestamp()
  });
  return leagueData;
}

export async function svc_getLeagueByCode(code) {
  const q = query(collection(db, "leagues"), where("code", "==", code));
  return new Promise(resolve => {
    const unsub = onSnapshot(q, snap => {
      unsub();
      if (snap.empty) { resolve(null); return; }
      resolve({ id: snap.docs[0].id, ...snap.docs[0].data() });
    });
  });
}

export async function svc_updateLeague(leagueId, patch) {
  await updateDoc(doc(db, "leagues", leagueId), patch);
}

// ── MANAGERS ──────────────────────────────────────────────────────────────
export async function svc_createManager(leagueId, managerData) {
  await setDoc(
    doc(db, "leagues", leagueId, "managers", managerData.id),
    { ...managerData, createdAt: serverTimestamp() }
  );
  return managerData;
}

export function svc_subscribeManagers(leagueId, onChange) {
  return onSnapshot(
    collection(db, "leagues", leagueId, "managers"),
    snap => onChange(snap.docs.map(d => ({ id: d.id, ...d.data() })))
  );
}

export async function svc_updateManager(leagueId, managerId, patch) {
  await updateDoc(
    doc(db, "leagues", leagueId, "managers", managerId), patch
  );
}

// ── SQUADS ────────────────────────────────────────────────────────────────
export async function svc_saveSquad(leagueId, managerId, squad) {
  await setDoc(
    doc(db, "leagues", leagueId, "squads", managerId), { squad }
  );
}

export function svc_subscribeSquad(leagueId, managerId, onChange) {
  return onSnapshot(
    doc(db, "leagues", leagueId, "squads", managerId),
    snap => { if (snap.exists()) onChange(snap.data().squad || []); }
  );
}

// ── FIX #7: Subscribe to ALL squads in real-time ──────────────────────────
export function svc_subscribeAllSquads(leagueId, onChange) {
  return onSnapshot(
    collection(db, "leagues", leagueId, "squads"),
    snap => {
      const allSquads = {};
      snap.docs.forEach(d => {
        allSquads[d.id] = d.data().squad || [];
      });
      onChange(allSquads);
    }
  );
}

// ── CLAIMS ────────────────────────────────────────────────────────────────
export async function svc_submitClaim(leagueId, claimData) {
  await setDoc(
    doc(db, "leagues", leagueId, "claims", claimData.id), claimData
  );
}

export async function svc_deleteClaim(leagueId, claimId) {
  await deleteDoc(doc(db, "leagues", leagueId, "claims", claimId));
}

export function svc_subscribeClaims(leagueId, onChange) {
  return onSnapshot(
    collection(db, "leagues", leagueId, "claims"),
    snap => onChange(snap.docs.map(d => ({ id: d.id, ...d.data() })))
  );
}

// ── TRADES ────────────────────────────────────────────────────────────────
export async function svc_submitTrade(leagueId, tradeData) {
  await setDoc(
    doc(db, "leagues", leagueId, "trades", tradeData.id), tradeData
  );
}

export async function svc_updateTrade(leagueId, tradeId, patch) {
  await updateDoc(doc(db, "leagues", leagueId, "trades", tradeId), patch);
}

export async function svc_deleteTrade(leagueId, tradeId) {
  await deleteDoc(doc(db, "leagues", leagueId, "trades", tradeId));
}

export function svc_subscribeTrades(leagueId, onChange) {
  return onSnapshot(
    collection(db, "leagues", leagueId, "trades"),
    snap => onChange(snap.docs.map(d => ({ id: d.id, ...d.data() })))
  );
}

// ── DRAFT ─────────────────────────────────────────────────────────────────
export async function svc_saveDraftState(leagueId, draftState) {
  await setDoc(doc(db, "leagues", leagueId, "draft", "state"), draftState);
}

export function svc_subscribeDraftState(leagueId, onChange) {
  return onSnapshot(
    doc(db, "leagues", leagueId, "draft", "state"),
    snap => { if (snap.exists()) onChange(snap.data()); }
  );
}

// ── FIX #1: Player cache ───────────────────────────────────────────────────
// Split into chunks of 200 — Firestore docs have a 1MB limit and
// ~1200 players would exceed it in a single write.
const PLAYER_CHUNK_SIZE = 200;

export async function svc_savePlayers(leagueId, players) {
  const entries = Object.entries(players);
  const chunks  = [];
  for (let i = 0; i < entries.length; i += PLAYER_CHUNK_SIZE) {
    chunks.push(Object.fromEntries(entries.slice(i, i + PLAYER_CHUNK_SIZE)));
  }
  await Promise.all(
    chunks.map((chunk, idx) =>
      setDoc(doc(db, "leagues", leagueId, "players", `chunk_${idx}`), {
        players: chunk,
        savedAt: serverTimestamp(),
      })
    )
  );
}

export async function svc_loadPlayers(leagueId) {
  const snap = await getDocs(collection(db, "leagues", leagueId, "players"));
  if (snap.empty) return null;
  const merged = {};
  snap.docs.forEach(d => {
    Object.assign(merged, d.data().players || {});
  });
  return Object.keys(merged).length > 0 ? merged : null;
}

// ── FIX #2: Player stats ───────────────────────────────────────────────────
// Stored per round: leagues/{id}/playerStats/{roundId}
export async function svc_savePlayerStats(leagueId, roundId, statsMap) {
  await setDoc(
    doc(db, "leagues", leagueId, "playerStats", String(roundId)),
    { stats: statsMap, savedAt: serverTimestamp() }
  );
}

export async function svc_loadPlayerStats(leagueId) {
  const snap = await getDocs(collection(db, "leagues", leagueId, "playerStats"));
  if (snap.empty) return {};
  const merged = {};
  snap.docs.forEach(d => {
    Object.assign(merged, d.data().stats || {});
  });
  return merged;
}

// ── FIX #8: Manager points persistence ────────────────────────────────────
export async function svc_saveManagerPoints(leagueId, managerId, roundId, roundPts, totalPts) {
  // Keep a scoring history doc for audit/display
  await setDoc(
    doc(db, "leagues", leagueId, "scores", `${managerId}_${roundId}`),
    { managerId, roundId, roundPts, totalPts, savedAt: serverTimestamp() }
  );
  // The manager doc itself is already updated by svc_updateManager in App.jsx
  // (CommissionerScreen calls svc_updateManager with roundPts + totalPts first,
  //  then calls this for the history record — so no double-write needed here)
}

// ── SESSION ───────────────────────────────────────────────────────────────
export function svc_saveSession(leagueId, managerId) {
  try {
    localStorage.setItem("wcf_leagueId",  leagueId);
    localStorage.setItem("wcf_managerId", managerId);
  } catch {}
}

export function svc_loadSession() {
  try {
    return {
      leagueId:  localStorage.getItem("wcf_leagueId"),
      managerId: localStorage.getItem("wcf_managerId"),
    };
  } catch { return { leagueId: null, managerId: null }; }
}

export function svc_clearSession() {
  try {
    localStorage.removeItem("wcf_leagueId");
    localStorage.removeItem("wcf_managerId");
  } catch {}
}

export function svc_subscribeLeague(leagueId, callback) {
  return onSnapshot(
    doc(db, "leagues", leagueId),
    snap => { if (snap.exists()) callback({ id: snap.id, ...snap.data() }); }
  );
}

// ── FIX #4: Real-time player stats subscription ────────────────────────────
// After commissioner runs scoring, all clients get updated points automatically
export function svc_subscribePlayerStats(leagueId, onChange) {
  return onSnapshot(
    collection(db, "leagues", leagueId, "playerStats"),
    snap => {
      const merged = {};
      snap.docs.forEach(d => {
        Object.assign(merged, d.data().stats || {});
      });
      onChange(merged);
    }
  );
}