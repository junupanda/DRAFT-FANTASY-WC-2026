import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import {
  initAuth,
  svc_createLeague, svc_getLeagueByCode, svc_updateLeague,
  svc_createManager, svc_subscribeManagers, svc_updateManager,
  svc_saveSquad, svc_subscribeSquad, svc_subscribeAllSquads,
  svc_submitClaim, svc_deleteClaim, svc_subscribeClaims,
  svc_submitTrade, svc_updateTrade, svc_deleteTrade, svc_subscribeTrades,
  svc_saveDraftState, svc_subscribeDraftState,
  svc_saveSession, svc_loadSession, svc_clearSession,
  svc_subscribeLeague,
  svc_savePlayers, svc_loadPlayers,
  svc_savePlayerStats, svc_loadPlayerStats,
  svc_saveManagerPoints,
  svc_subscribePlayerStats,
} from "./lib/firebaseServices";

import {
  fetchAllWCPlayers,
  fetchRoundStats,
  fetchLiveScores,
  fetchTodayFixtures,
  fetchUpcomingFixtures,
  fetchTopScorers,
} from "./lib/footballApi";

/* ─── DESIGN TOKENS ─────────────────────────────────────────────────────── */
const C = {
  bg:"#f8fafc", surface:"#ffffff", surface2:"#f1f5f9",
  border:"#e2e8f0", ink:"#0f172a", ink2:"#475569", ink3:"#64748b",
  accent:"#16a34a", accentDim:"rgba(22,163,74,0.12)",
  gold:"#f59e0b", silver:"#94a3b8", bronze:"#b45309",
  danger:"#dc2626", warn:"#d97706",
  gk:"#d97706", def:"#2563eb", mid:"#16a34a", fwd:"#dc2626",
  gkBg:"rgba(217,119,6,0.10)", defBg:"rgba(37,99,235,0.10)",
  midBg:"rgba(22,163,74,0.10)", fwdBg:"rgba(220,38,38,0.10)",
  r:10, rLg:16,
};
const POS_C  = { GK:C.gk,   DEF:C.def,   MID:C.mid,   FWD:C.fwd  };
const POS_BG = { GK:C.gkBg, DEF:C.defBg, MID:C.midBg, FWD:C.fwdBg };

/* ─── ROUND SCHEDULE (IST) ──────────────────────────────────────────────── */
const ROUNDS = [
  { id:1, label:"Round 1", stage:"Group Stage — MD1",
    freeAgencyIST: new Date("2026-06-10T23:00:00+05:30"),
    lockIST:       new Date("2026-06-11T23:00:00+05:30") },
  { id:2, label:"Round 2", stage:"Group Stage — MD2",
    freeAgencyIST: new Date("2026-06-17T20:00:00+05:30"),
    lockIST:       new Date("2026-06-18T20:00:00+05:30") },
  { id:3, label:"Round 3", stage:"Group Stage — MD3",
    freeAgencyIST: new Date("2026-06-23T23:00:00+05:30"),
    lockIST:       new Date("2026-06-24T23:00:00+05:30") },
  { id:4, label:"Round 4", stage:"Round of 32",
    freeAgencyIST: new Date("2026-06-27T23:00:00+05:30"),
    lockIST:       new Date("2026-06-28T23:00:00+05:30") },
  { id:5, label:"Round 5", stage:"Round of 16",
    freeAgencyIST: new Date("2026-07-03T23:00:00+05:30"),
    lockIST:       new Date("2026-07-04T23:00:00+05:30") },
  { id:6, label:"Round 6", stage:"Quarter-finals",
    freeAgencyIST: new Date("2026-07-08T23:00:00+05:30"),
    lockIST:       new Date("2026-07-09T23:00:00+05:30") },
  { id:7, label:"Round 7", stage:"Semi-finals",
    freeAgencyIST: new Date("2026-07-13T23:00:00+05:30"),
    lockIST:       new Date("2026-07-14T23:00:00+05:30") },
  { id:8, label:"Round 8", stage:"Final & 3rd Place",
    freeAgencyIST: new Date("2026-07-17T23:00:00+05:30"),
    lockIST:       new Date("2026-07-18T23:00:00+05:30") },
];

/* ─── PHASE / ROUND HELPERS ─────────────────────────────────────────────── */
function getMarketPhase(round, override = null) {
  if (override) return override;
  if (!round) return "waiver";
  const now = new Date();
  if (now >= round.lockIST)       return "locked";
  if (now >= round.freeAgencyIST) return "freeagency";
  return "waiver";
}
function getCurrentRound(overrideRoundId = null) {
  if (overrideRoundId) return ROUNDS.find(r => r.id === overrideRoundId) || ROUNDS[0];
  const now = new Date();
  return ROUNDS.find(r => now < r.lockIST) || ROUNDS[ROUNDS.length - 1];
}
function fmtCountdown(ms) {
  if (ms <= 0) return "0s";
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  if (h > 48) return `${Math.ceil(ms / 86400000)}d`;
  if (h > 0)  return `${h}h ${m}m`;
  return `${m}m ${s}s`;
}
function fmtIST(date) {
  return date.toLocaleString("en-IN", {
    timeZone:"Asia/Kolkata", day:"numeric", month:"short",
    hour:"2-digit", minute:"2-digit"
  });
}
function fmtKickoff(isoString) {
  if (!isoString) return "";
  const d = new Date(isoString);
  return d.toLocaleString("en-IN", {
    timeZone:"Asia/Kolkata", day:"numeric", month:"short",
    hour:"2-digit", minute:"2-digit",
  });
}

/* ─── ID / CODE GENERATORS ──────────────────────────────────────────────── */
function genId(prefix = "id") {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}
function genCode() {
  return Math.random().toString(36).toUpperCase().slice(2, 8);
}

/* ─── SQUAD / ROSTER RULES ──────────────────────────────────────────────── */
const SQUAD_COMPOSITION = { GK:2, DEF:5, MID:5, FWD:3 };
const MIN_STARTERS      = { GK:1, DEF:3, MID:3, FWD:1 };
const GK_SLOTS          = ["GK", "BGK"];

function isGKSlot(slot) { return GK_SLOTS.includes(slot); }

function validateSwap(squad, idA, idB, players) {
  const entA = squad.find(s => s.id === idA);
  const entB = squad.find(s => s.id === idB);
  if (!entA || !entB) return { valid:false, reason:"Player not found." };
  const pA = players[idA], pB = players[idB];
  if (!pA || !pB)     return { valid:false, reason:"Player data not loaded yet." };

  const slotAisGK = isGKSlot(entA.slot);
  const slotBisGK = isGKSlot(entB.slot);

  if (pA.pos === "GK" && !slotBisGK)
    return { valid:false, reason:`Goalkeepers can only swap with GK or Bench GK slots. ${pA.name} cannot move to an outfield spot.` };
  if (pB.pos === "GK" && !slotAisGK)
    return { valid:false, reason:`Goalkeepers can only swap with GK or Bench GK slots. ${pB.name} cannot move to an outfield spot.` };
  if (pA.pos !== "GK" && slotBisGK)
    return { valid:false, reason:`Outfield players cannot occupy goalkeeper slots. ${pA.name} is not a GK.` };
  if (pB.pos !== "GK" && slotAisGK)
    return { valid:false, reason:`Outfield players cannot occupy goalkeeper slots. ${pB.name} is not a GK.` };

  const simulated = squad.map(s => {
    if (s.id === idA) return { ...s, starting:entB.starting, slot:entB.slot };
    if (s.id === idB) return { ...s, starting:entA.starting, slot:entA.slot };
    return s;
  });
  const counts = { GK:0, DEF:0, MID:0, FWD:0 };
  simulated.filter(s => s.starting).forEach(s => {
    const p = players[s.id]; if (p) counts[p.pos]++;
  });
  for (const pos of ["GK","DEF","MID","FWD"]) {
    if (counts[pos] < MIN_STARTERS[pos])
      return { valid:false, reason:`Need at least ${MIN_STARTERS[pos]} ${pos} starting. This swap leaves ${counts[pos]}.` };
  }
  return { valid:true };
}

function getFormationString(squad, players) {
  const starters = squad.filter(s => s.starting);
  const def = starters.filter(s => players[s.id]?.pos === "DEF").length;
  const mid = starters.filter(s => players[s.id]?.pos === "MID").length;
  const fwd = starters.filter(s => players[s.id]?.pos === "FWD").length;
  return `${def}-${mid}-${fwd}`;
}

function buildDefaultSquad(playerIds, players) {
  const byPos = { GK:[], DEF:[], MID:[], FWD:[] };
  playerIds.forEach(id => {
    const p = players[id];
    if (p && byPos[p.pos]) byPos[p.pos].push(id);
  });
  const squad = [];
  if (byPos.GK[0]) squad.push({ id:byPos.GK[0],  starting:true,  slot:"GK",   captain:false, vc:false });
  if (byPos.GK[1]) squad.push({ id:byPos.GK[1],  starting:false, slot:"BGK",  captain:false, vc:false });
  byPos.DEF.slice(0,4).forEach((id,i) => squad.push({ id, starting:true,  slot:`DEF${i+1}`, captain:false, vc:false }));
  if (byPos.DEF[4]) squad.push({ id:byPos.DEF[4], starting:false, slot:"SUB1", captain:false, vc:false });
  byPos.MID.slice(0,4).forEach((id,i) => squad.push({ id, starting:true,  slot:`MID${i+1}`, captain:false, vc:false }));
  if (byPos.MID[4]) squad.push({ id:byPos.MID[4], starting:false, slot:"SUB2", captain:false, vc:false });
  byPos.FWD.slice(0,3).forEach((id,i) => squad.push({ id, starting:true,  slot:`FWD${i+1}`, captain:false, vc:false }));
  const firstOut = squad.find(s => s.starting && players[s.id]?.pos !== "GK");
  if (firstOut) firstOut.captain = true;
  return squad;
}

/* ═══════════════════════════════════════════════════════════════════════════
   SHARED UI COMPONENTS
═══════════════════════════════════════════════════════════════════════════ */

function PosPill({ pos, small }) {
  if (!pos) return null;
  return (
    <span style={{
      display:"inline-flex", alignItems:"center", justifyContent:"center",
      width:small?26:30, height:small?16:20, borderRadius:4,
      fontSize:small?8:9, fontWeight:900, letterSpacing:0.5,
      color:POS_C[pos]||C.ink3, background:POS_BG[pos]||C.surface2,
    }}>{pos}</span>
  );
}

function Avi({ name, size=32 }) {
  const colors = ["#6366f1","#0891b2","#059669","#d97706","#dc2626","#7c3aed","#0d9488","#ea580c"];
  const bg = colors[((name||"?").charCodeAt(0)) % colors.length];
  return (
    <div style={{
      width:size, height:size, borderRadius:"50%", background:bg, flexShrink:0,
      display:"flex", alignItems:"center", justifyContent:"center",
      fontWeight:900, fontSize:size*0.4, color:"#fff",
    }}>
      {(name||"?")[0].toUpperCase()}
    </div>
  );
}

function Chip({ children, color=C.ink2, bg=C.surface2, style={} }) {
  return (
    <span style={{
      display:"inline-block", padding:"2px 8px", borderRadius:99,
      fontSize:9, fontWeight:800, letterSpacing:0.5, textTransform:"uppercase",
      color, background:bg, ...style,
    }}>{children}</span>
  );
}

function Btn({ children, onClick, variant="primary", disabled, small, full, style={} }) {
  const variants = {
    primary: { bg:C.ink,     color:C.bg },
    accent:  { bg:C.accent,  color:"#fff" },
    ghost:   { bg:"transparent", color:C.ink, border:`1px solid ${C.border}` },
    danger:  { bg:C.danger,  color:"#fff" },
    dim:     { bg:C.surface2, color:C.ink2, border:`1px solid ${C.border}` },
    warn:    { bg:C.warn,    color:"#fff" },
  };
  const v = variants[variant] || variants.primary;
  return (
    <button
      onClick={disabled ? undefined : onClick}
      style={{
        padding: small?"6px 12px":"11px 18px",
        borderRadius:C.r, fontSize:small?11:13, fontWeight:800,
        fontFamily:"inherit", cursor:disabled?"not-allowed":"pointer",
        opacity:disabled?0.4:1, border:v.border||"none",
        background:v.bg, color:v.color,
        width:full?"100%":"auto", transition:"opacity .15s",
        WebkitTapHighlightColor:"transparent", ...style,
      }}
    >{children}</button>
  );
}

const Card = React.forwardRef(function Card({ children, style={} }, ref) {
  return (
    <div ref={ref} style={{
      background:C.surface, borderRadius:C.r,
      border:`1px solid ${C.border}`, overflow:"hidden", ...style,
    }}>{children}</div>
  );
});

function Divider() { return <div style={{ height:1, background:C.border }} />; }

function SectionHead({ eyebrow, title, sub }) {
  return (
    <div style={{ marginBottom:22 }}>
      {eyebrow && (
        <div style={{ fontSize:10, fontWeight:700, color:C.accent,
          letterSpacing:1.5, textTransform:"uppercase", marginBottom:5 }}>{eyebrow}</div>
      )}
      <div style={{ fontSize:24, fontWeight:900, color:C.ink, letterSpacing:-0.6, lineHeight:1.15 }}>{title}</div>
      {sub && <div style={{ fontSize:12, color:C.ink2, marginTop:4 }}>{sub}</div>}
    </div>
  );
}

function Input({ label, value, onChange, placeholder, type="text", style={} }) {
  return (
    <div style={{ marginBottom:14, ...style }}>
      {label && <div style={{ fontSize:11, fontWeight:700, color:C.ink2, marginBottom:6 }}>{label}</div>}
      <input
        type={type} value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        style={{
          width:"100%", boxSizing:"border-box", padding:"11px 14px",
          borderRadius:C.r, border:`1px solid ${C.border}`,
          background:C.surface, color:C.ink, fontSize:13, outline:"none",
          fontFamily:"inherit",
        }}
      />
    </div>
  );
}

function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

function RoundBanner({ phase, round, phaseOverride }) {
  const now = useNow();
  if (!round) return null;
  const msToFA   = round.freeAgencyIST - now;
  const msToLock = round.lockIST - now;
  const cfg = {
    waiver:     { label:"FA opens in",    ms:msToFA,   dot:C.accent, dim:"rgba(22,163,74,0.08)",  tc:C.accent, badge:"Waiver Wire" },
    freeagency: { label:"Locks in",       ms:msToLock, dot:C.warn,   dim:"rgba(217,119,6,0.08)",  tc:C.warn,   badge:"Free Agency" },
    locked:     { label:"Round locked",   ms:0,        dot:C.danger, dim:"rgba(220,38,38,0.08)",  tc:C.danger, badge:"Locked" },
  };
  const { label, ms, dot, dim, tc, badge } = cfg[phase] || cfg.locked;
  return (
    <div style={{
      background:dim, border:`1px solid ${dot}22`, borderRadius:C.r,
      padding:"10px 16px", display:"flex", alignItems:"center",
      justifyContent:"space-between", marginBottom:20, gap:12, flexWrap:"wrap",
    }}>
      <div style={{ display:"flex", alignItems:"center", gap:8, flexWrap:"wrap" }}>
        <div style={{ width:7, height:7, borderRadius:"50%", background:dot, boxShadow:`0 0 6px ${dot}`, flexShrink:0 }} />
        <span style={{ fontSize:12, fontWeight:700, color:tc }}>{round.label} · {round.stage}</span>
        <Chip color={tc} bg={`${dot}22`}>{badge}</Chip>
        {phaseOverride && <Chip color={C.warn} bg="rgba(217,119,6,0.12)">COMMISSIONER OVERRIDE</Chip>}
      </div>
      {ms > 0 && (
        <span style={{ fontSize:13, fontWeight:900, color:C.ink, letterSpacing:-0.3, fontVariantNumeric:"tabular-nums" }}>
          {label} <span style={{ color:tc }}>{fmtCountdown(ms)}</span>
        </span>
      )}
    </div>
  );
}

/* ── Live Match Card ───────────────────────────────────────────────────── */
function MatchCard({ fixture }) {
  const statusColor = fixture.isLive ? C.danger : fixture.isFinished ? C.ink3 : C.ink2;
  const statusLabel = fixture.isLive
    ? `🔴 ${fixture.elapsed}'`
    : fixture.isFinished
    ? "FT"
    : fmtKickoff(fixture.kickoff);

  return (
    <div style={{
      padding:"12px 14px",
      background: fixture.isLive ? "rgba(220,38,38,0.04)" : C.surface,
      border:`1px solid ${fixture.isLive ? C.danger+"33" : C.border}`,
      borderRadius:C.r, marginBottom:8,
    }}>
      <div style={{ display:"flex", alignItems:"center", gap:10 }}>
        {/* Home */}
        <div style={{ flex:1, textAlign:"right" }}>
          <div style={{ fontSize:13, fontWeight:800, color:C.ink }}>{fixture.homeFlag} {fixture.home}</div>
        </div>
        {/* Score / time */}
        <div style={{ textAlign:"center", minWidth:72 }}>
          {fixture.homeGoals !== null
            ? <div style={{ fontSize:20, fontWeight:900, color:C.ink, letterSpacing:-0.5 }}>
                {fixture.homeGoals} – {fixture.awayGoals}
              </div>
            : <div style={{ fontSize:12, fontWeight:700, color:C.ink3 }}>vs</div>
          }
          <div style={{ fontSize:10, fontWeight:700, color:statusColor, marginTop:2 }}>{statusLabel}</div>
        </div>
        {/* Away */}
        <div style={{ flex:1 }}>
          <div style={{ fontSize:13, fontWeight:800, color:C.ink }}>{fixture.awayFlag} {fixture.away}</div>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   SCREEN — WELCOME
═══════════════════════════════════════════════════════════════════════════ */
function WelcomeScreen({ onFlow }) {
  return (
    <div style={{
      minHeight:"100vh", background:C.bg, display:"flex", flexDirection:"column",
      alignItems:"center", justifyContent:"center", padding:"32px 20px",
    }}>
      <div style={{
        width:64, height:64, borderRadius:16, background:C.accent,
        display:"flex", alignItems:"center", justifyContent:"center",
        fontSize:32, marginBottom:20,
      }}>⚽</div>
      <div style={{ fontSize:28, fontWeight:900, color:C.ink, letterSpacing:-0.8, textAlign:"center", marginBottom:8 }}>
        World Cup Fantasy
      </div>
      <div style={{ fontSize:13, color:C.ink3, fontWeight:600, letterSpacing:1,
        textTransform:"uppercase", marginBottom:40 }}>WC 2026</div>
      <div style={{ width:"100%", maxWidth:360, display:"flex", flexDirection:"column", gap:12 }}>
        <Btn full onClick={() => onFlow("create")} variant="accent" style={{ fontSize:15, padding:"14px" }}>
          Create League
        </Btn>
        <Btn full onClick={() => onFlow("join")} variant="ghost" style={{ fontSize:15, padding:"14px" }}>
          Join League
        </Btn>
      </div>
      <div style={{ marginTop:32, fontSize:11, color:C.ink3, textAlign:"center" }}>
        WC 2026 · June 11 – July 19
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   SCREEN — CREATE LEAGUE
═══════════════════════════════════════════════════════════════════════════ */
function CreateLeagueScreen({ onBack, onCreated }) {
  const [leagueName,   setLeagueName]   = useState("");
  const [teamName,     setTeamName]     = useState("");
  const [managerCount, setManagerCount] = useState(8);
  const [draftDate,    setDraftDate]    = useState("");
  const [draftTime,    setDraftTime]    = useState("");
  const [timerSecs,    setTimerSecs]    = useState(90);
  const [loading,      setLoading]      = useState(false);
  const [error,        setError]        = useState("");

  async function handleCreate() {
    if (!leagueName.trim()) { setError("Enter a league name."); return; }
    if (!teamName.trim())   { setError("Enter your team name."); return; }
    setError("");
    setLoading(true);
    try {
      const code      = genCode();
      const leagueId  = genId("league");
      const managerId = genId("mgr");

      const leagueData = {
        id: leagueId,
        name: leagueName.trim(),
        code,
        managerCount,
        draftDate,
        draftTime,
        draftTimerSecs: timerSecs,
        draftStarted: false,
        draftComplete: false,
        phaseOverride: null,
        roundOverride: null,
        createdAt: new Date().toISOString(),
      };
      // FIX #5: host gets priority 1
      const managerData = {
        id: managerId,
        leagueId,
        teamName: teamName.trim(),
        isHost: true,
        isReady: false,
        waiverPriority: 1,
        totalPts: 0,
        roundPts: {},
        joinedAt: new Date().toISOString(),
      };

      await svc_createLeague(leagueData);
      await svc_createManager(leagueId, managerData);
      svc_saveSession(leagueId, managerId);
      onCreated(leagueData, managerData);
    } catch(e) {
      console.error(e);
      setError("Failed to create league. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ minHeight:"100vh", background:C.bg, padding:"24px 20px 40px" }}>
      <div style={{ maxWidth:480, margin:"0 auto" }}>
        <button onClick={onBack} style={{
          background:"none", border:"none", color:C.ink3,
          cursor:"pointer", fontSize:13, marginBottom:20, padding:0,
        }}>← Back</button>
        <SectionHead eyebrow="New League" title="Create League" />
        <Input label="League Name" value={leagueName} onChange={setLeagueName} placeholder="e.g. Office Cup 2026" />
        <Input label="Your Team Name" value={teamName} onChange={setTeamName} placeholder="e.g. FC Thakur" />
        <div style={{ marginBottom:14 }}>
          <div style={{ fontSize:11, fontWeight:700, color:C.ink2, marginBottom:8 }}>Number of Managers</div>
          <div style={{ display:"flex", flexWrap:"wrap", gap:8 }}>
            {[4,5,6,7,8,9,10,11,12].map(n => (
              <div key={n} onClick={() => setManagerCount(n)} style={{
                width:44, height:44, borderRadius:C.r,
                border:`2px solid ${managerCount===n ? C.accent : C.border}`,
                background: managerCount===n ? C.accentDim : C.surface,
                display:"flex", alignItems:"center", justifyContent:"center",
                fontSize:14, fontWeight:800,
                color: managerCount===n ? C.accent : C.ink, cursor:"pointer",
              }}>{n}</div>
            ))}
          </div>
        </div>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12, marginBottom:14 }}>
          <Input label="Draft Date" value={draftDate} onChange={setDraftDate} type="date" />
          <Input label="Draft Time" value={draftTime} onChange={setDraftTime} type="time" />
        </div>
        <div style={{ marginBottom:20 }}>
          <div style={{ fontSize:11, fontWeight:700, color:C.ink2, marginBottom:8 }}>Draft Timer (seconds/pick)</div>
          <div style={{ display:"flex", gap:8 }}>
            {[30,60,90,120,180].map(s => (
              <div key={s} onClick={() => setTimerSecs(s)} style={{
                flex:1, padding:"8px 4px", borderRadius:C.r,
                border:`2px solid ${timerSecs===s ? C.accent : C.border}`,
                background: timerSecs===s ? C.accentDim : C.surface,
                textAlign:"center", fontSize:12, fontWeight:800,
                color: timerSecs===s ? C.accent : C.ink, cursor:"pointer",
              }}>{s}s</div>
            ))}
          </div>
        </div>
        {error && (
          <div style={{ marginBottom:12, padding:"8px 12px", borderRadius:C.r,
            background:"rgba(220,38,38,0.08)", border:`1px solid ${C.danger}44`,
            fontSize:12, color:C.danger }}>{error}</div>
        )}
        <Btn full onClick={handleCreate} disabled={loading} variant="accent">
          {loading ? "Creating…" : "Create League"}
        </Btn>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   SCREEN — JOIN LEAGUE
═══════════════════════════════════════════════════════════════════════════ */
function JoinLeagueScreen({ onBack, onJoined }) {
  const [code,     setCode]     = useState("");
  const [teamName, setTeamName] = useState("");
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState("");

  async function handleJoin() {
    if (!code.trim())     { setError("Enter a league code."); return; }
    if (!teamName.trim()) { setError("Enter your team name."); return; }
    setError("");
    setLoading(true);
    try {
      const league = await svc_getLeagueByCode(code.trim().toUpperCase());
      if (!league) {
        setError("League not found. Check the code.");
        setLoading(false);
        return;
      }

      // FIX #5: assign waiver priority = current manager count + 1
      // We'll fetch current managers to get the right count
      const managerId  = genId("mgr");
      const existingManagers = await new Promise(resolve => {
        const unsub = svc_subscribeManagers(league.id, (m) => { unsub(); resolve(m); });
      });
      const managerData = {
        id: managerId,
        leagueId: league.id,
        teamName: teamName.trim(),
        isHost: false,
        isReady: false,
        waiverPriority: existingManagers.length + 1,
        totalPts: 0,
        roundPts: {},
        joinedAt: new Date().toISOString(),
      };

      await svc_createManager(league.id, managerData);
      svc_saveSession(league.id, managerId);
      onJoined(league, managerData);
    } catch(e) {
      console.error(e);
      setError("Failed to join league. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ minHeight:"100vh", background:C.bg, padding:"24px 20px 40px" }}>
      <div style={{ maxWidth:480, margin:"0 auto" }}>
        <button onClick={onBack} style={{
          background:"none", border:"none", color:C.ink3,
          cursor:"pointer", fontSize:13, marginBottom:20, padding:0,
        }}>← Back</button>
        <SectionHead eyebrow="Join" title="Join League" />
        <Input label="League Code" value={code} onChange={v => setCode(v.toUpperCase())} placeholder="e.g. ABC123" />
        <Input label="Your Team Name" value={teamName} onChange={setTeamName} placeholder="e.g. Real Chandigarh" />
        {error && (
          <div style={{ marginBottom:12, padding:"8px 12px", borderRadius:C.r,
            background:"rgba(220,38,38,0.08)", border:`1px solid ${C.danger}44`,
            fontSize:12, color:C.danger }}>{error}</div>
        )}
        <Btn full onClick={handleJoin} disabled={loading} variant="accent">
          {loading ? "Joining…" : "Join League"}
        </Btn>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   SCREEN — DRAFT LOBBY
═══════════════════════════════════════════════════════════════════════════ */
function DraftLobbyScreen({ league, managers, myManager, onStartDraft, onToggleReady }) {
  const allReady = managers.length >= 2 && managers.every(m => m.isReady || m.isHost);

  return (
    <div style={{ minHeight:"100vh", background:C.bg, padding:"24px 20px 40px" }}>
      <div style={{ maxWidth:480, margin:"0 auto" }}>
        <div style={{ textAlign:"center", marginBottom:28 }}>
          <div style={{ fontSize:11, fontWeight:700, color:C.ink3, letterSpacing:1,
            textTransform:"uppercase", marginBottom:6 }}>League</div>
          <div style={{ fontSize:26, fontWeight:900, color:C.ink, letterSpacing:-0.5 }}>{league.name}</div>
          <div style={{ marginTop:10, display:"inline-flex", alignItems:"center", gap:8,
            background:C.surface2, border:`1px solid ${C.border}`,
            borderRadius:C.r, padding:"8px 16px" }}>
            <span style={{ fontSize:11, fontWeight:700, color:C.ink3 }}>CODE</span>
            <span style={{ fontSize:18, fontWeight:900, color:C.ink, letterSpacing:2 }}>{league.code}</span>
            <button
              onClick={() => navigator.clipboard?.writeText(league.code)}
              style={{ background:"none", border:"none", color:C.accent, cursor:"pointer", fontSize:11, fontWeight:700 }}
            >Copy</button>
          </div>
        </div>

        <Card style={{ marginBottom:20 }}>
          <div style={{ padding:"12px 16px", borderBottom:`1px solid ${C.border}`,
            display:"flex", justifyContent:"space-between", alignItems:"center" }}>
            <span style={{ fontSize:12, fontWeight:800, color:C.ink }}>
              Managers ({managers.length}/{league.managerCount})
            </span>
            {allReady
              ? <Chip color={C.accent} bg={C.accentDim}>All Ready!</Chip>
              : <span style={{ fontSize:11, color:C.ink3 }}>Waiting…</span>
            }
          </div>
          {managers.map((m, i) => (
            <div key={m.id}>
              <div style={{ display:"flex", alignItems:"center", gap:12, padding:"11px 16px" }}>
                <Avi name={m.teamName} size={32} />
                <div style={{ flex:1 }}>
                  <div style={{ fontSize:13, fontWeight:700, color:C.ink }}>{m.teamName}</div>
                  {m.isHost && <span style={{ fontSize:9, fontWeight:800, color:C.accent, letterSpacing:0.5, textTransform:"uppercase" }}>Host</span>}
                </div>
                <div style={{ width:10, height:10, borderRadius:"50%",
                  background: m.isReady || m.isHost ? C.accent : C.border }} />
                <span style={{ fontSize:11, fontWeight:700, color: m.isReady||m.isHost ? C.accent : C.ink3 }}>
                  {m.isHost ? "Host" : m.isReady ? "Ready" : "Not Ready"}
                </span>
              </div>
              {i < managers.length-1 && <Divider />}
            </div>
          ))}
          {managers.length < league.managerCount && (
            <div style={{ padding:"14px 16px", textAlign:"center" }}>
              <span style={{ fontSize:11, color:C.ink3 }}>
                Waiting for {league.managerCount - managers.length} more manager{league.managerCount - managers.length !== 1 ? "s" : ""}…
              </span>
            </div>
          )}
        </Card>

        {myManager && !myManager.isHost && (
          <Btn full onClick={onToggleReady} variant={myManager.isReady ? "ghost" : "accent"} style={{ marginBottom:12 }}>
            {myManager.isReady ? "Not Ready" : "Mark as Ready"}
          </Btn>
        )}
        {myManager && myManager.isHost && (
          <>
            <Btn full onClick={onStartDraft} disabled={managers.length < 2 && !allReady} variant="primary">
              {allReady ? "Start Draft" : "Waiting for managers…"}
            </Btn>
            {!allReady && managers.length >= 2 && (
              <Btn full onClick={onStartDraft} variant="ghost" style={{ marginTop:8 }}>
                Start Anyway (override)
              </Btn>
            )}
          </>
        )}
        {league.draftDate && (
          <div style={{ marginTop:16, textAlign:"center", fontSize:12, color:C.ink3 }}>
            Scheduled: {league.draftDate} at {league.draftTime || "TBD"} IST
          </div>
        )}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   SCREEN — DRAFT ROOM
═══════════════════════════════════════════════════════════════════════════ */
function DraftRoomScreen({ league, managers, myManager, players, onDraftComplete }) {
    const orderedManagers = useMemo(() => {
    if (!league.draftOrder || league.draftOrder.length === 0) return managers;
    return league.draftOrder.map(id => managers.find(m => m.id === id)).filter(Boolean);
  }, [managers, league.draftOrder]);

  const totalManagers = orderedManagers.length;
  const TOTAL_PICKS   = totalManagers * 15;

  const POS_LIMITS = { GK:2, DEF:5, MID:5, FWD:3 };

  const [picks,     setPicks]     = useState([]);
  const [curPick,   setCurPick]   = useState(0);
  const [timer,     setTimer]     = useState(league.draftTimerSecs || 90);
  const [posFilter, setPosFilter] = useState("ALL");
  const [search,    setSearch]    = useState("");
  const [draftDone, setDraftDone] = useState(false);

  // Track pos counts per manager from picks
  function getPosCountsForManager(managerId, currentPicks) {
    const counts = { GK:0, DEF:0, MID:0, FWD:0 };
    currentPicks.filter(p => p.managerId === managerId).forEach(p => {
      const pos = players[p.playerId]?.pos;
      if (pos) counts[pos]++;
    });
    return counts;
  }

  useEffect(() => {
    const unsub = svc_subscribeDraftState(league.id, (state) => {
      const newPicks = state.picks || [];
      const cur      = state.currentPick || 0;
      setPicks(newPicks);
      setCurPick(cur);

      if (state.complete && !draftDone) {
        setDraftDone(true);
        // Only build squads if players are loaded
        if (Object.keys(players).length > 0) {
          const squadMap = {};
          managers.forEach(m => { squadMap[m.id] = []; });
          newPicks.forEach(pk => { if (squadMap[pk.managerId]) squadMap[pk.managerId].push(pk.playerId); });
          const squads = {};
          Object.entries(squadMap).forEach(([mid, ids]) => {
            squads[mid] = buildDefaultSquad(ids, players);
          });
          setTimeout(() => onDraftComplete(squads), 400);
        } else {
          // Players not loaded yet — wait and retry
          const retryInterval = setInterval(() => {
            if (Object.keys(players).length > 0) {
              clearInterval(retryInterval);
              const squadMap = {};
              managers.forEach(m => { squadMap[m.id] = []; });
              newPicks.forEach(pk => { if (squadMap[pk.managerId]) squadMap[pk.managerId].push(pk.playerId); });
              const squads = {};
              Object.entries(squadMap).forEach(([mid, ids]) => {
                squads[mid] = buildDefaultSquad(ids, players);
              });
              onDraftComplete(squads);
            }
          }, 500);
        }
      }
    });
    return unsub;
  }, [league.id, players]); // eslint-disable-line

  function snakeManagerIdx(pickNum) {
    const round = Math.floor(pickNum / totalManagers);
    const pos   = pickNum % totalManagers;
    return round % 2 === 0 ? pos : totalManagers - 1 - pos;
  }

  const managerIdx = snakeManagerIdx(curPick);
  const curManager = curPick < TOTAL_PICKS ? orderedManagers[managerIdx] : null;
  const isMyTurn   = curManager?.id === myManager?.id;
  const roundNum   = Math.floor(curPick / totalManagers) + 1;

  const takenIds = useMemo(() => new Set(picks.map(p => p.playerId)), [picks]);
  const playerList = Object.values(players);

  // My current pos counts
  const myPosCounts = useMemo(
    () => getPosCountsForManager(myManager?.id, picks),
    [picks, myManager?.id] // eslint-disable-line
  );

  // For auto-pick: get pos counts for any manager
  function getAvailableForManager(managerId, currentPicks) {
    const counts = getPosCountsForManager(managerId, currentPicks);
    return playerList
      .filter(p => !takenIds.has(p.id))
      .filter(p => (counts[p.pos] || 0) < POS_LIMITS[p.pos])
      .sort((a, b) => (b.rating || 0) - (a.rating || 0));
  }

  const pool = playerList
    .filter(p => !takenIds.has(p.id))
    .filter(p => posFilter === "ALL" || p.pos === posFilter)
    .filter(p => !search || p.name.toLowerCase().includes(search.toLowerCase()))
    // Dim out positions that are full for current manager
    .sort((a, b) => (b.rating || 0) - (a.rating || 0));

  useEffect(() => {
    if (curPick >= TOTAL_PICKS) return;
    setTimer(league.draftTimerSecs || 90);
    const t = setInterval(() => {
      setTimer(v => {
        if (v <= 1) {
          if (myManager?.isHost) {
            const mgr = managers[snakeManagerIdx(curPick)];
            const available = getAvailableForManager(mgr?.id, picks);
            if (available.length && mgr) doPick(available[0].id, mgr);
          }
          return league.draftTimerSecs || 90;
        }
        return v - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [curPick]); // eslint-disable-line


  async function doPick(playerId, mgr = curManager) {
    if (!mgr) return;
    // Enforce position limit
    const pos = players[playerId]?.pos;
    const counts = getPosCountsForManager(mgr.id, picks);
    if (pos && counts[pos] >= POS_LIMITS[pos]) return; // blocked

    const nextPickNum = curPick + 1;
    const newPick = {
      n:         nextPickNum,
      round:     roundNum,
      managerId: mgr.id,
      teamName:  mgr.teamName,
      playerId,
    };
    const nextPicks  = [...picks, newPick];
    const isComplete = nextPickNum >= TOTAL_PICKS;

    await svc_saveDraftState(league.id, {
      picks:       nextPicks,
      currentPick: nextPickNum,
      complete:    isComplete,
    });
  }

  const timerPct = (timer / (league.draftTimerSecs || 90)) * 100;
  const myPicks  = picks.filter(p => p.managerId === myManager?.id);

  if (playerList.length === 0) {
    return (
      <div style={{ padding:"40px 20px", textAlign:"center" }}>
        <div style={{ fontSize:24, marginBottom:12 }}>⏳</div>
        <div style={{ fontSize:16, fontWeight:700, color:C.ink }}>Loading players…</div>
        <div style={{ fontSize:12, color:C.ink3, marginTop:8 }}>Fetching WC 2026 squads…</div>
      </div>
    );
  }

  return (
    <div style={{ padding:"20px 16px 100px" }}>
      <SectionHead eyebrow={`Snake Draft · ${totalManagers} managers · 15 rounds`} title="Draft Room" />

      <Card style={{
        marginBottom:14,
        background: isMyTurn ? `linear-gradient(135deg,${C.accent}18,${C.surface})` : C.surface,
      }}>
        <div style={{ padding:"16px 18px" }}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:12 }}>
            <div>
              <div style={{ fontSize:10, fontWeight:700, color:C.ink3, letterSpacing:0.8, textTransform:"uppercase" }}>
                Round {roundNum} · Pick {Math.min(curPick+1, TOTAL_PICKS)}/{TOTAL_PICKS}
              </div>
              <div style={{ fontSize:22, fontWeight:900, color: isMyTurn ? C.accent : C.ink, marginTop:4 }}>
                {curPick >= TOTAL_PICKS ? "Draft Complete!" : isMyTurn ? "Your Pick!" : `${curManager?.teamName}'s turn`}
              </div>
            </div>
            {curPick < TOTAL_PICKS && (
              <div style={{ textAlign:"right" }}>
                <div style={{ fontSize:32, fontWeight:900, letterSpacing:-1, fontVariantNumeric:"tabular-nums",
                  color: timer < 20 ? C.danger : isMyTurn ? C.accent : C.ink }}>{timer}</div>
                <div style={{ width:60, height:3, background:C.border, borderRadius:2, marginTop:4 }}>
                  <div style={{ height:"100%", background: timer < 20 ? C.danger : C.accent,
                    width:`${timerPct}%`, borderRadius:2, transition:"width 1s linear" }} />
                </div>
              </div>
            )}
          </div>
          <div style={{ display:"flex", gap:4, overflowX:"auto", paddingBottom:2, WebkitOverflowScrolling:"touch" }}>
            {orderedManagers.map((m, i) => {
              const isNow = i === managerIdx && curPick < TOTAL_PICKS;
              return (
                <div key={m.id} style={{
                  flexShrink:0, padding:"3px 9px", borderRadius:99,
                  fontSize:10, fontWeight:800, whiteSpace:"nowrap",
                  background: isNow ? C.ink : C.surface2,
                  color: isNow ? (m.id === myManager?.id ? C.accent : "#fff") : C.ink3,
                  border:`1px solid ${isNow ? C.ink : C.border}`,
                }}>{m.teamName.split(" ")[0]}</div>
              );
            })}
          </div>
        </div>
      </Card>

      {/* My squad pos counter */}
      {myPicks.length > 0 && (
        <Card style={{ padding:"10px 16px", marginBottom:10 }}>
          <div style={{ display:"flex", justifyContent:"space-between" }}>
            {Object.entries(POS_LIMITS).map(([pos, max]) => {
              const cur = myPosCounts[pos] || 0;
              const full = cur >= max;
              return (
                <div key={pos} style={{ textAlign:"center" }}>
                  <div style={{ fontSize:13, fontWeight:900,
                    color: full ? C.ink3 : POS_C[pos] }}>{cur}/{max}</div>
                  <div style={{ fontSize:9, fontWeight:700, color: full ? C.ink3 : POS_C[pos] }}>{pos}</div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {curPick < TOTAL_PICKS && (
        <>
          <div style={{ display:"flex", gap:6, marginBottom:8, flexWrap:"wrap" }}>
            {["ALL","GK","DEF","MID","FWD"].map(f => (
              <Btn key={f} variant={posFilter===f?"primary":"dim"} small onClick={() => setPosFilter(f)} style={{ minWidth:42 }}>{f}</Btn>
            ))}
          </div>
          <input
            value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Search players…"
            style={{ width:"100%", boxSizing:"border-box", padding:"9px 14px", borderRadius:C.r,
              border:`1px solid ${C.border}`, background:C.surface, color:C.ink,
              fontSize:12, marginBottom:8, outline:"none", fontFamily:"inherit" }}
          />
          <Card style={{ maxHeight:"35vh", overflowY:"auto", WebkitOverflowScrolling:"touch", marginBottom:12 }}>
            {pool.slice(0, 50).map((p, i) => {
              const posFull = isMyTurn && (myPosCounts[p.pos] || 0) >= POS_LIMITS[p.pos];
              return (
                <div key={p.id}>
                  <div style={{ display:"flex", alignItems:"center", padding:"10px 14px", gap:10,
                    opacity: (!isMyTurn || posFull) ? 0.4 : 1 }}>
                    <span style={{ fontSize:14 }}>{p.flag || "🏳️"}</span>
                    <PosPill pos={p.pos} small />
                    <div style={{ flex:1, minWidth:0 }}>
                      <div style={{ fontSize:12, fontWeight:700, color:C.ink, overflow:"hidden", whiteSpace:"nowrap", textOverflow:"ellipsis" }}>{p.name}</div>
                      <div style={{ fontSize:10, color: posFull ? C.danger : C.ink3 }}>
                        {p.country}{posFull ? " · Position full" : ""}
                      </div>
                    </div>
                    <Btn small disabled={!isMyTurn || posFull} variant="accent" onClick={() => doPick(p.id)}>
                      {posFull ? "Full" : "Pick"}
                    </Btn>
                  </div>
                  {i < pool.length-1 && <Divider />}
                </div>
              );
            })}
            {pool.length === 0 && (
              <div style={{ padding:20, textAlign:"center", color:C.ink3, fontSize:12 }}>
                No available players match your filter.
              </div>
            )}
          </Card>
        </>
      )}

      <div style={{ fontSize:10, fontWeight:700, color:C.ink3, letterSpacing:0.8,
        textTransform:"uppercase", marginBottom:8 }}>Pick Feed</div>
      <Card style={{ maxHeight:180, overflowY:"auto", WebkitOverflowScrolling:"touch", marginBottom:14 }}>
        {picks.length === 0
          ? <div style={{ padding:"20px", textAlign:"center", color:C.ink3, fontSize:12 }}>Picks will appear here</div>
          : [...picks].reverse().map((pk, i) => {
            const p = players[pk.playerId];
            return (
              <div key={i}>
                <div style={{ display:"flex", alignItems:"center", padding:"9px 14px", gap:10 }}>
                  <div style={{ fontSize:10, fontWeight:700, color:C.ink3, width:26 }}>#{pk.n}</div>
                  <PosPill pos={p?.pos} small />
                  <div style={{ flex:1, fontSize:12, fontWeight:700, color:C.ink, overflow:"hidden", whiteSpace:"nowrap", textOverflow:"ellipsis" }}>
                    {p?.flag || "🏳️"} {p?.name || pk.playerId}
                  </div>
                  <div style={{ fontSize:11, fontWeight: pk.managerId===myManager?.id ? 800 : 400,
                    color: pk.managerId===myManager?.id ? C.accent : C.ink3, flexShrink:0 }}>
                    {pk.teamName}
                  </div>
                </div>
                {i < picks.length-1 && <Divider />}
              </div>
            );
          })
        }
      </Card>

      {myPicks.length > 0 && (
        <div>
          <div style={{ fontSize:10, fontWeight:700, color:C.ink3, letterSpacing:0.8,
            textTransform:"uppercase", marginBottom:8 }}>Your Squad ({myPicks.length}/15)</div>
          <div style={{ display:"flex", flexWrap:"wrap", gap:6 }}>
            {myPicks.map(pk => {
              const p = players[pk.playerId];
              if (!p) return null;
              return (
                <div key={pk.playerId} style={{
                  padding:"4px 10px", borderRadius:99,
                  background:POS_BG[p.pos]||C.surface2, border:`1px solid ${C.border}`,
                  fontSize:11, fontWeight:700, color:POS_C[p.pos]||C.ink,
                }}>{p.flag || "🏳️"} {p.name}</div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   SCREEN — HOME
/* ═══════════════════════════════════════════════════════════════════════════
   SCREEN — HOME
═══════════════════════════════════════════════════════════════════════════ */
function HomeScreen({ league, managers, myManager, round, phase, phaseOverride }) {
  const sorted = [...managers].sort((a, b) => (b.totalPts||0) - (a.totalPts||0));
  const medals = [C.gold, C.silver, C.bronze];
  const myRank = sorted.findIndex(m => m.id === myManager?.id) + 1;
  const rankSuffix = ["st","nd","rd"][myRank-1] || "th";

  // FIX #4: top scorers from API
  const [topScorers,   setTopScorers]   = useState([]);
  const [scorersLoading, setScorersLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setScorersLoading(true);
    fetchTopScorers(8)
      .then(data => { if (!cancelled) setTopScorers(data); })
      .catch(() => {})
      .finally(() => { if (!cancelled) setScorersLoading(false); });
    return () => { cancelled = true; };
  }, []);

  return (
    <div style={{ padding:"20px 16px 100px" }}>
      <RoundBanner phase={phase} round={round} phaseOverride={phaseOverride} />
      <Card style={{ padding:"20px", marginBottom:20,
        background:`linear-gradient(135deg,${C.surface} 0%,${C.surface2} 100%)` }}>
        <div style={{ display:"flex", alignItems:"center", gap:14, marginBottom:16 }}>
          <Avi name={myManager?.teamName} size={44} />
          <div>
            <div style={{ fontSize:11, color:C.ink3, fontWeight:700, textTransform:"uppercase", letterSpacing:0.8 }}>Your Team</div>
            <div style={{ fontSize:20, fontWeight:900, color:C.ink }}>{myManager?.teamName}</div>
          </div>
          <div style={{ marginLeft:"auto", textAlign:"right" }}>
            <div style={{ fontSize:28, fontWeight:900, color:C.accent, letterSpacing:-1 }}>{myManager?.totalPts || 0}</div>
            <div style={{ fontSize:10, color:C.ink3, fontWeight:700 }}>TOTAL PTS</div>
          </div>
        </div>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:10 }}>
          {[
            ["Rank", `${myRank}${rankSuffix}`],
            ["League", league.name.length > 8 ? league.name.slice(0,8)+"…" : league.name],
            ["Managers", managers.length],
          ].map(([l, v]) => (
            <div key={l} style={{ background:C.bg, borderRadius:8, padding:"10px 12px", textAlign:"center" }}>
              <div style={{ fontSize:16, fontWeight:900, color:C.ink }}>{v}</div>
              <div style={{ fontSize:10, color:C.ink3, fontWeight:600, marginTop:2 }}>{l}</div>
            </div>
          ))}
        </div>
      </Card>

      {/* FIX #4: Real top scorers */}
      <div style={{ marginBottom:20 }}>
        <div style={{ fontSize:11, fontWeight:700, color:C.ink3, letterSpacing:1,
          textTransform:"uppercase", marginBottom:10 }}>Top Scorers · WC 2026</div>
        <Card>
          {scorersLoading ? (
            <div style={{ padding:"20px", textAlign:"center", color:C.ink3, fontSize:12 }}>Loading…</div>
          ) : topScorers.length === 0 ? (
            <div style={{ padding:"20px", textAlign:"center", color:C.ink3, fontSize:12 }}>No data yet</div>
          ) : (
            topScorers.map((p, i) => (
              <div key={p.id}>
                <div style={{ display:"flex", alignItems:"center", gap:10, padding:"10px 14px" }}>
                  <div style={{ fontSize:12, fontWeight:900, color: i<3?[C.gold,C.silver,C.bronze][i]:C.ink3, width:20, textAlign:"center" }}>{i+1}</div>
                  <span style={{ fontSize:16 }}>{p.flag}</span>
                  <PosPill pos={p.pos} small />
                  <div style={{ flex:1, minWidth:0 }}>
                    <div style={{ fontSize:12, fontWeight:700, color:C.ink, overflow:"hidden", whiteSpace:"nowrap", textOverflow:"ellipsis" }}>{p.name}</div>
                    <div style={{ fontSize:10, color:C.ink3 }}>{p.country}</div>
                  </div>
                  <div style={{ textAlign:"right", flexShrink:0 }}>
                    <div style={{ fontSize:14, fontWeight:900, color:C.accent }}>{p.goals} ⚽</div>
                    {p.assists > 0 && <div style={{ fontSize:10, color:C.ink3 }}>{p.assists} assist{p.assists !== 1 ? "s" : ""}</div>}
                  </div>
                </div>
                {i < topScorers.length-1 && <Divider />}
              </div>
            ))
          )}
        </Card>
      </div>

      <div style={{ fontSize:11, fontWeight:700, color:C.ink3, letterSpacing:1,
        textTransform:"uppercase", marginBottom:10 }}>League Table</div>
      <Card>
        <div style={{ display:"grid", gridTemplateColumns:"28px 1fr 60px 60px",
          padding:"8px 16px", borderBottom:`1px solid ${C.border}` }}>
          {["#","Team","Pts","W#"].map(h => (
            <div key={h} style={{ fontSize:9, fontWeight:700, color:C.ink3, letterSpacing:0.8, textTransform:"uppercase" }}>{h}</div>
          ))}
        </div>
        {sorted.map((m, i) => {
          const isMe = m.id === myManager?.id;
          return (
            <div key={m.id}>
              <div style={{ display:"grid", gridTemplateColumns:"28px 1fr 60px 60px",
                alignItems:"center", padding:"13px 16px",
                background: isMe ? "rgba(22,163,74,0.05)" : "transparent" }}>
                <div style={{ fontSize:13, fontWeight:900, color: i < 3 ? medals[i] : C.ink3 }}>{i+1}</div>
                <div style={{ display:"flex", alignItems:"center", gap:8, minWidth:0 }}>
                  <Avi name={m.teamName} size={26} />
                  <span style={{ fontSize:12, fontWeight:isMe?800:600, color:C.ink,
                    overflow:"hidden", whiteSpace:"nowrap", textOverflow:"ellipsis" }}>
                    {m.teamName}
                    {isMe && <Chip color={C.accent} bg={C.accentDim} style={{ marginLeft:6 }}>YOU</Chip>}
                    {m.isHost && <Chip color={C.ink3} bg={C.surface2} style={{ marginLeft:4 }}>HOST</Chip>}
                  </span>
                </div>
                <div style={{ fontSize:15, fontWeight:900, color:C.ink }}>{m.totalPts||0}</div>
                <div style={{ fontSize:11, color:C.ink3 }}>W#{m.waiverPriority||"—"}</div>
              </div>
              {i < sorted.length-1 && <Divider />}
            </div>
          );
        })}
      </Card>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   SCORING ENGINE
═══════════════════════════════════════════════════════════════════════════ */
const SCORING = {
  appearancePart:1, appearanceFull:1,
  assist:3, yellowCard:-1, redCard:-2, ownGoal:-2,
  winPen:2, concedePen:-1,
  goal:        { GK:9,  DEF:7, MID:6, FWD:5 },
  cleanSheet:  { GK:5,  DEF:5, MID:1, FWD:0 },
  addlGoalConc:{ GK:-1, DEF:-1, MID:0, FWD:0 },
  penSave:3, savePer3:1,
  per3Tackles:1, per2Chances:1, per2Shots:1, fkBonus:1,
};

function calcPoints(pos, stats = {}) {
  const {
    mins=0, goals=0, assists=0, yc=0, rc=0, og=0,
    winPen=0, concPen=0, saves=0, penSave=0,
    cleanSheet=false, goalsConceded=0,
    tackles=0, chances=0, shots=0, fkGoal=false,
  } = stats;
  let pts = 0;
  if (mins > 0)   pts += SCORING.appearancePart;
  if (mins >= 60) pts += SCORING.appearanceFull;
  pts += goals * (SCORING.goal[pos] || 0);
  pts += assists * SCORING.assist;
  pts += yc * SCORING.yellowCard;
  pts += rc * SCORING.redCard;
  pts += og * SCORING.ownGoal;
  pts += winPen * SCORING.winPen;
  pts += concPen * SCORING.concedePen;
  if (fkGoal) pts += SCORING.fkBonus;
  if (mins >= 60 && cleanSheet) pts += SCORING.cleanSheet[pos] || 0;
  if ((pos==="GK"||pos==="DEF") && goalsConceded > 1) pts += (goalsConceded-1) * (SCORING.addlGoalConc[pos]||0);
  if (pos==="GK") { pts += Math.floor(saves/3)*SCORING.savePer3; if(penSave) pts += SCORING.penSave; }
  if (pos==="MID") { pts += Math.floor(tackles/3)*SCORING.per3Tackles; pts += Math.floor(chances/2)*SCORING.per2Chances; }
  if (pos==="FWD") pts += Math.floor(shots/2)*SCORING.per2Shots;
  return pts;
}

function getPlayerPts(playerId, roundId, playerStats) {
  const key = `${playerId}_${roundId}`;
  const stats = playerStats[key];
  if (!stats) return null;
  if (typeof stats.pts === "number") return stats.pts;
  return null;
}

/* ═══════════════════════════════════════════════════════════════════════════
   SCREEN — POINTS
═══════════════════════════════════════════════════════════════════════════ */
function PointsScreen({ squad, players, playerStats, myManager, round, phase, phaseOverride }) {
  const starters      = squad.filter(s => s.starting);
  const benchGK       = squad.find(s => s.slot === "BGK");
  const benchOutfield = squad.filter(s => !s.starting && s.slot !== "BGK");

  // FIX #3: Live matches + today's fixtures
  const [liveFixtures,  setLiveFixtures]  = useState([]);
  const [todayFixtures, setTodayFixtures] = useState([]);
  const [fixtureTab,    setFixtureTab]    = useState("live");
  const [fixturesLoading, setFixturesLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setFixturesLoading(true);
      try {
        const [live, today] = await Promise.all([
          fetchLiveScores(),
          fetchTodayFixtures(),
        ]);
        if (!cancelled) {
          setLiveFixtures(live);
          // today's fixtures excluding already-live ones
          const liveIds = new Set(live.map(f => f.id));
          setTodayFixtures(today.filter(f => !liveIds.has(f.id)));
        }
      } catch(e) {
        console.warn("Fixture fetch failed:", e);
      } finally {
        if (!cancelled) setFixturesLoading(false);
      }
    }
    load();
    // Refresh live scores every 60s
    const interval = setInterval(load, 60_000);
    return () => { cancelled = true; clearInterval(interval); };
  }, []);

  function ptsDisplay(playerId, isCaptain) {
    const raw = getPlayerPts(playerId, round?.id, playerStats);
    if (raw === null) return "—";
    return isCaptain ? raw * 2 : raw;
  }

  const totalPts = starters.reduce((sum, s) => {
    const raw = getPlayerPts(s.id, round?.id, playerStats);
    if (raw === null) return sum;
    return sum + (s.captain ? raw * 2 : raw);
  }, 0);

  const byPos = pos => starters.filter(s => players[s.id]?.pos === pos);
  const allFixtures = fixtureTab === "live" ? liveFixtures : todayFixtures;

  function PitchRow({ slots, label }) {
    return (
      <div style={{ marginBottom:12 }}>
        <div style={{ textAlign:"center", fontSize:8, fontWeight:700,
          color:"rgba(255,255,255,0.35)", letterSpacing:1.5, textTransform:"uppercase", marginBottom:6 }}>{label}</div>
        <div style={{ display:"flex", justifyContent:"space-evenly", flexWrap:"wrap", gap:4 }}>
          {slots.map(slot => {
            const p = players[slot.id];
            if (!p) return null;
            return (
              <div key={slot.id} style={{ display:"flex", flexDirection:"column", alignItems:"center", width:56 }}>
                <div style={{ position:"relative" }}>
                  <div style={{
                    width:40, height:40, borderRadius:"50%",
                    background:POS_BG[p.pos], border:`2px solid ${slot.captain?C.gold:POS_C[p.pos]}`,
                    display:"flex", alignItems:"center", justifyContent:"center",
                    fontWeight:900, fontSize:11, color:POS_C[p.pos],
                  }}>{p.pos}</div>
                  {slot.captain && (
                    <div style={{ position:"absolute", top:-4, right:-4, width:15, height:15,
                      borderRadius:"50%", background:C.gold, border:`1.5px solid #1a5c2a`,
                      display:"flex", alignItems:"center", justifyContent:"center",
                      fontSize:7, fontWeight:900, color:"#000" }}>C</div>
                  )}
                  {slot.vc && (
                    <div style={{ position:"absolute", top:-4, right:-4, width:15, height:15,
                      borderRadius:"50%", background:C.silver, border:`1.5px solid #1a5c2a`,
                      display:"flex", alignItems:"center", justifyContent:"center",
                      fontSize:7, fontWeight:900, color:"#000" }}>V</div>
                  )}
                  <div style={{ position:"absolute", bottom:-4, right:-4,
                    background:C.accent, borderRadius:99, padding:"1px 5px",
                    fontSize:9, fontWeight:900, color:"#000", border:`1px solid #1a5c2a` }}>
                    {ptsDisplay(slot.id, slot.captain)}
                  </div>
                </div>
                <div style={{ fontSize:8, fontWeight:700, color:"rgba(255,255,255,0.85)",
                  marginTop:8, textAlign:"center", maxWidth:52,
                  overflow:"hidden", whiteSpace:"nowrap", textOverflow:"ellipsis" }}>
                  {(p.name||"").split(" ").pop()}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding:"20px 16px 100px" }}>
      <RoundBanner phase={phase} round={round} phaseOverride={phaseOverride} />

      {/* FIX #3: Live match data */}
      <div style={{ marginBottom:16 }}>
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:8 }}>
          <div style={{ fontSize:11, fontWeight:700, color:C.ink3, letterSpacing:1, textTransform:"uppercase" }}>
            {liveFixtures.length > 0 ? `🔴 ${liveFixtures.length} Live` : "Matches"}
          </div>
          <div style={{ display:"flex", gap:6 }}>
            {[["live","Live"],["today","Today"]].map(([id,label]) => (
              <button key={id} onClick={() => setFixtureTab(id)} style={{
                padding:"4px 10px", borderRadius:99, border:"none", cursor:"pointer",
                fontFamily:"inherit", fontWeight:800, fontSize:10,
                background: fixtureTab===id ? C.ink : C.surface2,
                color: fixtureTab===id ? C.bg : C.ink3,
              }}>{label}</button>
            ))}
          </div>
        </div>
        {fixturesLoading ? (
          <div style={{ padding:"16px", textAlign:"center", color:C.ink3, fontSize:12 }}>Loading…</div>
        ) : allFixtures.length === 0 ? (
          <div style={{ padding:"16px", textAlign:"center", color:C.ink3, fontSize:12,
            background:C.surface, borderRadius:C.r, border:`1px solid ${C.border}` }}>
            {fixtureTab === "live" ? "No live matches right now" : "No matches today"}
          </div>
        ) : (
          allFixtures.map(f => <MatchCard key={f.id} fixture={f} />)
        )}
      </div>

      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, marginBottom:16 }}>
        <Card style={{ padding:"14px", textAlign:"center" }}>
          <div style={{ fontSize:28, fontWeight:900, color:C.accent, letterSpacing:-1 }}>{totalPts}</div>
          <div style={{ fontSize:10, color:C.ink3, fontWeight:700 }}>ROUND PTS</div>
        </Card>
        <Card style={{ padding:"14px", textAlign:"center" }}>
          <div style={{ fontSize:11, color:C.ink3, fontWeight:700, marginBottom:4 }}>TEAM</div>
          <div style={{ fontSize:14, fontWeight:900, color:C.ink,
            overflow:"hidden", whiteSpace:"nowrap", textOverflow:"ellipsis" }}>
            {myManager?.teamName || "—"}
          </div>
        </Card>
      </div>

      {squad.length === 0 ? (
        <Card style={{ padding:"30px", textAlign:"center" }}>
          <div style={{ fontSize:13, color:C.ink3 }}>No squad set yet.</div>
        </Card>
      ) : (
        <>
          <div style={{
            background:"linear-gradient(180deg,#1a5c2a 0%,#1e7a33 50%,#1a5c2a 100%)",
            borderRadius:C.rLg, padding:"18px 10px 14px",
            border:"2px solid #14532d", marginBottom:14,
          }}>
            <PitchRow slots={byPos("GK")}  label="GK" />
            <PitchRow slots={byPos("DEF")} label="DEF" />
            <PitchRow slots={byPos("MID")} label="MID" />
            <PitchRow slots={byPos("FWD")} label="FWD" />
          </div>
          <Card style={{ padding:"12px 16px" }}>
            <div style={{ fontSize:10, fontWeight:700, color:C.ink3, letterSpacing:1,
              textTransform:"uppercase", marginBottom:10 }}>Bench</div>
            {benchGK && (() => {
              const p = players[benchGK.id];
              return p ? (
                <div style={{ marginBottom:10, paddingBottom:10, borderBottom:`1px solid ${C.border}` }}>
                  <div style={{ fontSize:8, fontWeight:700, color:C.gk, letterSpacing:1,
                    textTransform:"uppercase", marginBottom:6 }}>Bench Goalkeeper</div>
                  <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                    <PosPill pos={p.pos} small />
                    <div style={{ flex:1, minWidth:0 }}>
                      <div style={{ fontSize:12, fontWeight:700, color:C.ink,
                        overflow:"hidden", whiteSpace:"nowrap", textOverflow:"ellipsis" }}>{p.name}</div>
                      <div style={{ fontSize:10, color:C.ink3 }}>{p.country}</div>
                    </div>
                    <div style={{ fontSize:13, fontWeight:900, color:C.ink3, flexShrink:0 }}>
                      {ptsDisplay(benchGK.id, false)} pts
                    </div>
                  </div>
                </div>
              ) : null;
            })()}
            <div style={{ fontSize:8, fontWeight:700, color:C.ink3, letterSpacing:1,
              textTransform:"uppercase", marginBottom:8 }}>Outfield Substitutes</div>
            <div style={{ display:"flex", justifyContent:"space-around" }}>
              {benchOutfield.map((s, i) => {
                const p = players[s.id];
                if (!p) return null;
                return (
                  <div key={s.id} style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:3 }}>
                    <PosPill pos={p.pos} small />
                    <div style={{ fontSize:9, fontWeight:700, color:C.ink2,
                      overflow:"hidden", whiteSpace:"nowrap", maxWidth:52, textOverflow:"ellipsis" }}>
                      {(p.name||"").split(" ").pop()}
                    </div>
                    <div style={{ fontSize:9, color:C.ink3 }}>Sub {i+1}</div>
                    <div style={{ fontSize:11, fontWeight:800, color:C.ink3 }}>
                      {ptsDisplay(s.id, false)}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   SCREEN — PICK TEAM
═══════════════════════════════════════════════════════════════════════════ */
function PickTeamScreen({ squad, setSquad, players, playerStats, round, phase, phaseOverride, league, myManager }) {
  const isLocked = phase === "locked";

  const [draft,       setDraft]       = useState(() => squad.map(s => ({...s})));
  const [hasChanges,  setHasChanges]  = useState(false);
  const [saveMsg,     setSaveMsg]     = useState(null);
  const [swapFrom,    setSwapFrom]    = useState(null);
  const [swapError,   setSwapError]   = useState("");
  const [swapConfirm, setSwapConfirm] = useState(null);
  const [sheet,       setSheet]       = useState(null);

  useEffect(() => { setDraft(squad.map(s => ({...s}))); setHasChanges(false); }, [squad]);

  const starters      = draft.filter(s => s.starting);
  const benchGK       = draft.find(s => s.slot === "BGK");
  const benchOutfield = draft.filter(s => !s.starting && s.slot !== "BGK");
  const formation     = getFormationString(draft, players);
  const captain       = draft.find(s => s.captain);

  const posCount = { GK:0, DEF:0, MID:0, FWD:0 };
  draft.forEach(s => { const p = players[s.id]; if (p) posCount[p.pos]++; });

  function applyDraft(fn) { setDraft(fn); setHasChanges(true); setSaveMsg(null); }

  async function saveTeam() {
    if (isLocked) return;
    const saved = draft.map(s => ({...s}));
    setSquad(saved);
    if (league?.id && myManager?.id) {
      await svc_saveSquad(league.id, myManager.id, saved);
    }
    setHasChanges(false);
    setSaveMsg("success");
    setTimeout(() => setSaveMsg(null), 3000);
  }

  function handleTileClick(id) {
    if (isLocked) return;
    if (swapFrom !== null) {
      if (swapFrom === id) { setSwapFrom(null); setSwapError(""); return; }
      const check = validateSwap(draft, swapFrom, id, players);
      if (!check.valid) { setSwapError(check.reason); return; }
      setSwapError("");
      setSwapConfirm({ idA:swapFrom, idB:id });
      setSwapFrom(null);
      return;
    }
    setSheet(sheet === id ? null : id);
  }

  function confirmSwap() {
    if (!swapConfirm) return;
    const { idA, idB } = swapConfirm;
    applyDraft(sq => {
      const a = sq.find(s => s.id === idA);
      const b = sq.find(s => s.id === idB);
      if (!a || !b) return sq;
      return sq.map(s =>
        s.id === idA ? {...s, starting:b.starting, slot:b.slot} :
        s.id === idB ? {...s, starting:a.starting, slot:a.slot} : s
      );
    });
    setSwapConfirm(null);
  }

  function setCaptain(id) {
    if (isLocked) return;
    applyDraft(sq => sq.map(s => ({...s, captain:s.id===id, vc:s.vc&&s.id!==id})));
    setSheet(null);
  }
  function setVC(id) {
    if (isLocked) return;
    applyDraft(sq => sq.map(s => ({...s, vc:s.id===id, captain:s.captain&&s.id!==id})));
    setSheet(null);
  }
  function startSwap(id) { setSwapFrom(id); setSheet(null); setSwapError(""); }

  const sheetPlayer    = sheet        ? players[sheet]               : null;
  const swapFromPlayer = swapFrom     ? players[swapFrom]            : null;
  const confPA         = swapConfirm  ? players[swapConfirm.idA]     : null;
  const confPB         = swapConfirm  ? players[swapConfirm.idB]     : null;
  const confAIsStarter = swapConfirm  ? draft.find(s => s.id===swapConfirm.idA)?.starting : false;

  const byPos = pos => starters.filter(s => players[s.id]?.pos === pos);

  function ptsLabel(playerId, isCaptain) {
    const raw = getPlayerPts(playerId, round?.id, playerStats);
    if (raw === null) return "—";
    return isCaptain ? raw * 2 : raw;
  }

  function PlayerTile({ slot }) {
    const p = players[slot.id];
    if (!p) return null;
    const isSwapSrc    = swapFrom === slot.id;
    const isSwapTarget = swapFrom !== null && swapFrom !== slot.id;
    const borderColor  = isSwapSrc ? C.warn : isSwapTarget ? "rgba(255,255,255,0.35)" :
      slot.captain ? C.gold : slot.vc ? C.silver : POS_C[p.pos];

    return (
      <div onClick={() => handleTileClick(slot.id)}
        style={{ display:"flex", flexDirection:"column", alignItems:"center",
          cursor:isLocked?"default":"pointer", width:56, position:"relative" }}>
        <div style={{
          width:42, height:42, borderRadius:"50%",
          background: isSwapSrc ? "rgba(251,191,36,0.15)" : POS_BG[p.pos],
          border:`2.5px solid ${borderColor}`,
          display:"flex", alignItems:"center", justifyContent:"center",
          fontWeight:900, fontSize:11, color:POS_C[p.pos], position:"relative",
          boxShadow: isSwapSrc ? `0 0 10px ${C.warn}55` : "none",
        }}>
          {p.pos}
          {slot.captain && (
            <div style={{ position:"absolute", top:-5, right:-5, width:16, height:16,
              borderRadius:"50%", background:C.gold, border:`1.5px solid #1a5c2a`,
              display:"flex", alignItems:"center", justifyContent:"center",
              fontSize:8, fontWeight:900, color:"#000" }}>C</div>
          )}
          {slot.vc && (
            <div style={{ position:"absolute", top:-5, right:-5, width:16, height:16,
              borderRadius:"50%", background:C.silver, border:`1.5px solid #1a5c2a`,
              display:"flex", alignItems:"center", justifyContent:"center",
              fontSize:8, fontWeight:900, color:"#000" }}>V</div>
          )}
        </div>
        <div style={{ fontSize:8, fontWeight:800,
          color: isSwapTarget ? "rgba(255,255,255,0.45)" : "rgba(255,255,255,0.95)",
          marginTop:5, textAlign:"center", maxWidth:54,
          overflow:"hidden", whiteSpace:"nowrap", textOverflow:"ellipsis" }}>
          {(p.name||"").split(" ").pop()}
        </div>
        <div style={{ fontSize:9, fontWeight:800, color: slot.captain ? C.gold : C.accent }}>
          {ptsLabel(slot.id, slot.captain)}
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding:"20px 16px 160px", position:"relative" }}
      onClick={() => { if (!swapFrom) setSheet(null); }}>

      {isLocked && (
        <div style={{ background:"rgba(220,38,38,0.08)", border:`1px solid ${C.danger}44`,
          borderRadius:C.r, padding:"11px 16px", marginBottom:14, textAlign:"center" }}>
          <span style={{ fontSize:13, fontWeight:800, color:C.danger }}>
            🔒 Roster locked for {round?.label} — no changes allowed
          </span>
        </div>
      )}

      {swapError && (
        <div style={{ background:"rgba(220,38,38,0.08)", border:`1px solid ${C.danger}44`,
          borderRadius:C.r, padding:"10px 14px", marginBottom:12,
          display:"flex", alignItems:"flex-start", gap:8 }}>
          <span style={{ fontSize:14, flexShrink:0 }}>⛔</span>
          <span style={{ fontSize:12, color:C.danger, fontWeight:600, lineHeight:1.5, flex:1 }}>{swapError}</span>
          <button onClick={e => { e.stopPropagation(); setSwapError(""); }}
            style={{ background:"none", border:"none", color:C.ink3, cursor:"pointer", fontSize:14, flexShrink:0 }}>×</button>
        </div>
      )}

      {swapFrom && !isLocked && (
        <div style={{ background:"rgba(251,191,36,0.1)", border:`1px solid ${C.warn}44`,
          borderRadius:C.r, padding:"10px 16px", marginBottom:14,
          display:"flex", alignItems:"center", justifyContent:"space-between" }}>
          <span style={{ fontSize:12, fontWeight:700, color:C.warn }}>
            Swapping <strong>{swapFromPlayer?.name?.split(" ").pop()}</strong> — tap a player to swap
          </span>
          <button onClick={e => { e.stopPropagation(); setSwapFrom(null); setSwapError(""); }}
            style={{ background:"none", border:"none", color:C.ink3, cursor:"pointer", fontSize:13, fontWeight:700, padding:"2px 8px" }}>
            Cancel
          </button>
        </div>
      )}

      {!swapFrom && (
        <>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:10, marginBottom:14 }}>
            <Card style={{ padding:"10px 14px", textAlign:"center" }}>
              <div style={{ fontSize:20, fontWeight:900, color:C.accent, letterSpacing:-0.5 }}>—</div>
              <div style={{ fontSize:9, color:C.ink3, fontWeight:700, textTransform:"uppercase" }}>GW Pts</div>
            </Card>
            <Card style={{ padding:"10px 14px", textAlign:"center" }}>
              <div style={{ fontSize:20, fontWeight:900, color:C.ink, letterSpacing:-0.5 }}>{formation}</div>
              <div style={{ fontSize:9, color:C.ink3, fontWeight:700, textTransform:"uppercase" }}>Formation</div>
            </Card>
            <Card style={{ padding:"10px 14px", textAlign:"center" }}>
              <div style={{ fontSize:12, fontWeight:900, color:C.gold, letterSpacing:-0.3,
                overflow:"hidden", whiteSpace:"nowrap", textOverflow:"ellipsis" }}>
                {captain ? (players[captain.id]?.name||"").split(" ").pop() : "—"}
              </div>
              <div style={{ fontSize:9, color:C.ink3, fontWeight:700, textTransform:"uppercase" }}>Captain</div>
            </Card>
          </div>
          <Card style={{ padding:"10px 16px", marginBottom:14 }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
              {Object.entries(SQUAD_COMPOSITION).map(([pos, req]) => (
                <div key={pos} style={{ textAlign:"center" }}>
                  <div style={{ fontSize:13, fontWeight:900, color: posCount[pos]===req ? C.ink : C.danger }}>
                    {posCount[pos]}/{req}
                  </div>
                  <div style={{ fontSize:9, fontWeight:700, color:POS_C[pos] }}>{pos}</div>
                </div>
              ))}
            </div>
          </Card>
        </>
      )}

      {squad.length === 0 ? (
        <Card style={{ padding:"30px", textAlign:"center", marginBottom:14 }}>
          <div style={{ fontSize:13, color:C.ink3 }}>Your squad will appear here after the draft.</div>
        </Card>
      ) : (
        <>
          <div
            style={{ background:"linear-gradient(180deg,#1a5c2a 0%,#1e7a33 50%,#1a5c2a 100%)",
              borderRadius:C.rLg, padding:"16px 10px 12px", border:"2px solid #14532d", marginBottom:10 }}
            onClick={e => e.stopPropagation()}
          >
            {["GK","DEF","MID","FWD"].map(pos => (
              <div key={pos} style={{ marginBottom:12 }}>
                <div style={{ textAlign:"center", fontSize:8, fontWeight:700,
                  color:"rgba(255,255,255,0.3)", letterSpacing:1.5, textTransform:"uppercase", marginBottom:6 }}>{pos}</div>
                <div style={{ display:"flex", justifyContent:"space-evenly" }}>
                  {byPos(pos).map(slot => <PlayerTile key={slot.id} slot={slot} />)}
                </div>
              </div>
            ))}
          </div>

          <Card style={{ padding:"10px 14px 14px", marginBottom:12 }} onClick={e => e.stopPropagation()}>
            <div style={{ fontSize:9, fontWeight:700, color:C.ink3, letterSpacing:1,
              textTransform:"uppercase", marginBottom:10 }}>Bench</div>
            {benchGK && (() => {
              const p = players[benchGK.id];
              if (!p) return null;
              const isSwapSrc    = swapFrom === benchGK.id;
              const isSwapTarget = swapFrom !== null && swapFrom !== benchGK.id;
              return (
                <div style={{ marginBottom:10, paddingBottom:10, borderBottom:`2px dashed ${C.border}` }}>
                  <div style={{ fontSize:8, fontWeight:800, color:C.gk, letterSpacing:1,
                    textTransform:"uppercase", marginBottom:6 }}>Bench Goalkeeper</div>
                  <div onClick={() => handleTileClick(benchGK.id)}
                    style={{ display:"flex", alignItems:"center", gap:10, padding:"8px 10px",
                      borderRadius:C.r, cursor:isLocked?"default":"pointer",
                      border:`1.5px solid ${isSwapSrc?C.warn:isSwapTarget?C.border+"88":C.gk+"44"}`,
                      background:isSwapSrc?"rgba(251,191,36,0.08)":"rgba(217,119,6,0.04)",
                      boxShadow:isSwapSrc?`0 0 8px ${C.warn}44`:"none" }}>
                    <PosPill pos={p.pos} small />
                    <div style={{ flex:1, minWidth:0 }}>
                      <div style={{ fontSize:12, fontWeight:800, color:C.ink,
                        overflow:"hidden", whiteSpace:"nowrap", textOverflow:"ellipsis" }}>{p.name}</div>
                      <div style={{ fontSize:10, color:C.ink3 }}>{p.country}</div>
                    </div>
                    <div style={{ fontSize:11, fontWeight:900, color:C.ink3, flexShrink:0 }}>
                      {ptsLabel(benchGK.id, false)} pts
                    </div>
                  </div>
                </div>
              );
            })()}
            <div style={{ fontSize:8, fontWeight:800, color:C.ink3, letterSpacing:1,
              textTransform:"uppercase", marginBottom:8 }}>Outfield Substitutes</div>
            <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:6 }}>
              {benchOutfield.map((slot, i) => {
                const p = players[slot.id];
                if (!p) return null;
                const isSwapSrc    = swapFrom === slot.id;
                const isSwapTarget = swapFrom !== null && swapFrom !== slot.id;
                return (
                  <div key={slot.id} onClick={() => handleTileClick(slot.id)}
                    style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:3,
                      padding:"8px 4px", borderRadius:C.r, cursor:isLocked?"default":"pointer",
                      border:`1.5px solid ${isSwapSrc?C.warn:isSwapTarget?C.border+"88":C.border}`,
                      background:isSwapSrc?"rgba(251,191,36,0.08)":C.surface2,
                      boxShadow:isSwapSrc?`0 0 8px ${C.warn}44`:"none" }}>
                    <div style={{ fontSize:8, fontWeight:700, color:C.ink3, letterSpacing:0.5, textTransform:"uppercase" }}>Sub {i+1}</div>
                    <PosPill pos={p.pos} small />
                    <div style={{ fontSize:10, fontWeight:800, color:C.ink, textAlign:"center",
                      overflow:"hidden", whiteSpace:"nowrap", textOverflow:"ellipsis", maxWidth:64 }}>
                      {(p.name||"").split(" ").pop()}
                    </div>
                    <div style={{ fontSize:9, color:C.ink3, textAlign:"center",
                      overflow:"hidden", whiteSpace:"nowrap", textOverflow:"ellipsis", maxWidth:64 }}>
                      {p.country}
                    </div>
                    <div style={{ fontSize:11, fontWeight:900, color:C.accent }}>
                      {ptsLabel(slot.id, false)}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </>
      )}

      <div style={{ marginBottom:4 }}>
        {!isLocked && hasChanges && (
          <div style={{ display:"flex", alignItems:"center", gap:6, marginBottom:8,
            padding:"8px 12px", borderRadius:C.r,
            background:"rgba(251,191,36,0.08)", border:`1px solid ${C.warn}44` }}>
            <div style={{ width:7, height:7, borderRadius:"50%", background:C.warn }} />
            <span style={{ fontSize:11, fontWeight:700, color:C.warn }}>You have unsaved changes</span>
          </div>
        )}
        {!isLocked && saveMsg === "success" && (
          <div style={{ display:"flex", alignItems:"center", gap:6, marginBottom:8,
            padding:"8px 12px", borderRadius:C.r,
            background:"rgba(22,163,74,0.08)", border:`1px solid ${C.accent}44` }}>
            <span style={{ fontSize:14 }}>✅</span>
            <span style={{ fontSize:11, fontWeight:700, color:C.accent }}>Team saved</span>
          </div>
        )}
        {!isLocked
          ? <Btn onClick={saveTeam} full disabled={!hasChanges} variant={hasChanges?"accent":"dim"}>
              {hasChanges ? "Save Team" : "No changes to save"}
            </Btn>
          : <Btn full disabled variant="dim">Roster Locked — Save Disabled</Btn>
        }
      </div>

      {sheet && sheetPlayer && !isLocked && (
        <div style={{ position:"fixed", bottom:64, left:0, right:0, zIndex:150,
          display:"flex", justifyContent:"center", padding:"0 16px" }}
          onClick={e => e.stopPropagation()}>
          <div style={{ background:C.surface, border:`1px solid ${C.border}`, borderRadius:C.rLg,
            padding:"14px 16px", width:"100%", maxWidth:600,
            boxShadow:"0 -4px 40px rgba(0,0,0,0.55)" }}>
            <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:14,
              paddingBottom:12, borderBottom:`1px solid ${C.border}` }}>
              <div style={{ width:36, height:36, borderRadius:"50%",
                background:POS_BG[sheetPlayer.pos], border:`2px solid ${POS_C[sheetPlayer.pos]}`,
                display:"flex", alignItems:"center", justifyContent:"center",
                fontSize:10, fontWeight:900, color:POS_C[sheetPlayer.pos] }}>{sheetPlayer.pos}</div>
              <div style={{ flex:1, minWidth:0 }}>
                <div style={{ fontSize:14, fontWeight:800, color:C.ink,
                  overflow:"hidden", whiteSpace:"nowrap", textOverflow:"ellipsis" }}>{sheetPlayer.name}</div>
                <div style={{ fontSize:11, color:C.ink3 }}>{sheetPlayer.country}</div>
              </div>
              <button onClick={() => setSheet(null)}
                style={{ background:C.surface2, border:`1px solid ${C.border}`,
                  borderRadius:C.r, color:C.ink2, cursor:"pointer", fontSize:11,
                  fontWeight:700, padding:"4px 12px", flexShrink:0 }}>Close</button>
            </div>
            <div style={{ display:"grid",
              gridTemplateColumns:sheetPlayer.pos==="GK" ? "1fr" : "1fr 1fr 1fr", gap:8 }}>
              {sheetPlayer.pos !== "GK" && (
                <button onClick={() => setCaptain(sheet)} style={{
                  background: draft.find(s=>s.id===sheet)?.captain ? "rgba(251,191,36,0.15)" : C.surface2,
                  border:`1.5px solid ${draft.find(s=>s.id===sheet)?.captain ? C.gold : C.border}`,
                  borderRadius:C.r, padding:"12px 8px", cursor:"pointer", fontFamily:"inherit" }}>
                  <div style={{ fontSize:16, fontWeight:900, color:C.gold, marginBottom:4 }}>C</div>
                  <div style={{ fontSize:11, fontWeight:700, color:C.ink }}>Captain</div>
                  <div style={{ fontSize:9, color:C.ink3, marginTop:2 }}>2× points</div>
                </button>
              )}
              {sheetPlayer.pos !== "GK" && (
                <button onClick={() => setVC(sheet)} style={{
                  background: draft.find(s=>s.id===sheet)?.vc ? "rgba(148,163,184,0.15)" : C.surface2,
                  border:`1.5px solid ${draft.find(s=>s.id===sheet)?.vc ? C.silver : C.border}`,
                  borderRadius:C.r, padding:"12px 8px", cursor:"pointer", fontFamily:"inherit" }}>
                  <div style={{ fontSize:16, fontWeight:900, color:C.silver, marginBottom:4 }}>V</div>
                  <div style={{ fontSize:11, fontWeight:700, color:C.ink }}>Vice-Cap</div>
                  <div style={{ fontSize:9, color:C.ink3, marginTop:2 }}>If C plays 0</div>
                </button>
              )}
              <button onClick={() => startSwap(sheet)} style={{
                background:C.surface2, border:`1.5px solid ${C.border}`,
                borderRadius:C.r, padding:"12px 8px", cursor:"pointer", fontFamily:"inherit" }}>
                <div style={{ fontSize:14, fontWeight:900, color:C.ink, marginBottom:4 }}>↔</div>
                <div style={{ fontSize:11, fontWeight:700, color:C.ink }}>Swap</div>
                <div style={{ fontSize:9, color:C.ink3, marginTop:2 }}>
                  {sheetPlayer.pos==="GK" ? "GK slots only" : "Tap to pick"}
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      {swapConfirm && confPA && confPB && (
        <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.7)", zIndex:200,
          display:"flex", alignItems:"center", justifyContent:"center", padding:"0 20px" }}
          onClick={() => setSwapConfirm(null)}>
          <div style={{ background:C.surface, borderRadius:C.rLg, padding:"24px 20px",
            width:"100%", maxWidth:380, boxShadow:"0 8px 60px rgba(0,0,0,0.5)" }}
            onClick={e => e.stopPropagation()}>
            <div style={{ fontSize:13, fontWeight:700, color:C.ink3, textTransform:"uppercase",
              letterSpacing:0.8, marginBottom:16 }}>Confirm Substitution</div>
            <div style={{ display:"flex", alignItems:"stretch", gap:12, marginBottom:20 }}>
              <div style={{ flex:1, padding:"12px", borderRadius:C.r,
                background:"rgba(220,38,38,0.06)", border:`1px solid ${C.danger}33`, textAlign:"center" }}>
                <div style={{ fontSize:10, fontWeight:700, color:C.danger, letterSpacing:0.8, marginBottom:8 }}>SUB OUT</div>
                <PosPill pos={confAIsStarter ? confPA.pos : confPB.pos} small />
                <div style={{ fontSize:14, fontWeight:900, color:C.ink, marginTop:8, lineHeight:1.3 }}>
                  {confAIsStarter ? confPA.name : confPB.name}
                </div>
                <div style={{ fontSize:10, color:C.ink3, marginTop:3 }}>
                  {confAIsStarter ? confPA.country : confPB.country}
                </div>
              </div>
              <div style={{ display:"flex", alignItems:"center", fontSize:18, color:C.ink3 }}>⇄</div>
              <div style={{ flex:1, padding:"12px", borderRadius:C.r,
                background:"rgba(22,163,74,0.06)", border:`1px solid ${C.accent}33`, textAlign:"center" }}>
                <div style={{ fontSize:10, fontWeight:700, color:C.accent, letterSpacing:0.8, marginBottom:8 }}>SUB IN</div>
                <PosPill pos={confAIsStarter ? confPB.pos : confPA.pos} small />
                <div style={{ fontSize:14, fontWeight:900, color:C.ink, marginTop:8, lineHeight:1.3 }}>
                  {confAIsStarter ? confPB.name : confPA.name}
                </div>
                <div style={{ fontSize:10, color:C.ink3, marginTop:3 }}>
                  {confAIsStarter ? confPB.country : confPA.country}
                </div>
              </div>
            </div>
            <div style={{ display:"flex", gap:10 }}>
              <Btn variant="ghost" onClick={() => setSwapConfirm(null)} style={{ flex:1 }}>Cancel</Btn>
              <Btn variant="accent" onClick={confirmSwap} style={{ flex:1 }}>Confirm</Btn>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   SCREEN — TRANSACTIONS
═══════════════════════════════════════════════════════════════════════════ */
function TransactionsScreen({
  squad, setSquad, managers, myManager,
  players, playerStats,
  pendingClaims, setPendingClaims,
  pendingTrades, setPendingTrades,
  round, phase, phaseOverride,
  leagueId,
  allSquads,       // FIX #7
}) {
  const [tab,         setTab]         = useState("waivers");
  const [posF,        setPosF]        = useState("ALL");
  const [search,      setSearch]      = useState("");
  const [claimStep,   setClaimStep]   = useState(null);
  const [dropSel,     setDropSel]     = useState(null);
  const [posError,    setPosError]    = useState("");
  const [tradeTarget, setTradeTarget] = useState(null);
  const [myOffer,     setMyOffer]     = useState(null);
  const [theirWant,   setTheirWant]   = useState(null);
  const [tradeError,  setTradeError]  = useState("");

  const isLocked     = phase === "locked";
  const isFreeAgency = phase === "freeagency";
  const isWaiver     = phase === "waiver";

  const ownedIds       = new Set(squad.map(s => s.id));
  const mySquadPlayers = squad.map(s => players[s.id]).filter(Boolean);

  // FIX #7: build allOwnedIds from real-time squads of ALL managers
  const allOwnedIds = useMemo(() => {
    const ids = new Set();
    Object.values(allSquads || {}).forEach(sq => {
      (sq || []).forEach(s => ids.add(s.id));
    });
    return ids;
  }, [allSquads]);

  let freeAgents = Object.values(players)
    .filter(p => !allOwnedIds.has(p.id))
    .filter(p => posF === "ALL" || p.pos === posF)
    .filter(p => !search || p.name.toLowerCase().includes(search.toLowerCase()));

  const myPendingClaims  = pendingClaims.filter(c => c.managerId === myManager?.id && c.roundId === round?.id);
  const myOutgoingTrades = pendingTrades.filter(t => t.fromId === myManager?.id);
  const myIncomingTrades = pendingTrades.filter(t => t.toId   === myManager?.id && t.status === "pending");

  function claimPlayer(pid) { setClaimStep(pid); setDropSel(null); setPosError(""); }

  async function submitClaim() {
    if (!dropSel || !claimStep) return;
    const addPos  = players[claimStep]?.pos;
    const dropPos = players[dropSel]?.pos;
    if (addPos !== dropPos) {
      setPosError(`Position mismatch: can only replace a ${dropPos} with another ${dropPos}.`);
      return;
    }
    setPosError("");
    if (isFreeAgency) {
      const newSquad = squad.map(s => s.id === dropSel ? {...s, id:claimStep, captain:false, vc:false} : s);
      setSquad(newSquad);
      if (leagueId && myManager?.id) await svc_saveSquad(leagueId, myManager.id, newSquad);
    } else {
      const claim = {
        id: genId("claim"),
        managerId:   myManager?.id,
        managerName: myManager?.teamName,
        playerId:    claimStep,
        dropId:      dropSel,
        roundId:     round?.id,
        submittedAt: new Date().toISOString(),
      };
      setPendingClaims(prev => [...prev.filter(c => c.playerId !== claimStep), claim]);
      await svc_submitClaim(leagueId, claim);
    }
    setClaimStep(null);
    setDropSel(null);
  }

  // FIX #6: Firestore-based trade execution — both sides update immediately
  async function sendTrade() {
    if (!tradeTarget || !myOffer || !theirWant) return;
    const myPos    = players[myOffer]?.pos;
    const theirPos = players[theirWant]?.pos;
    if (myPos !== theirPos) {
      setTradeError(`Position mismatch: offering a ${myPos} for a ${theirPos}. Must be same position.`);
      return;
    }
    setTradeError("");
    const trade = {
      id:          genId("trade"),
      fromId:      myManager?.id,
      fromName:    myManager?.teamName,
      toId:        tradeTarget,
      toName:      managers.find(m => m.id === tradeTarget)?.teamName,
      offerId:     myOffer,
      wantId:      theirWant,
      status:      "pending",
      roundId:     round?.id,
      submittedAt: new Date().toISOString(),
    };
    setPendingTrades(prev => [...prev, trade]);
    await svc_submitTrade(leagueId, trade);
    setTradeTarget(null); setMyOffer(null); setTheirWant(null);
  }

  // FIX #6: Accept trade — execute both squads in Firestore immediately
  async function acceptTrade(trade) {
    if (isLocked) return;

    // Update sender's squad: replace offerId with wantId
    const senderSquad = allSquads[trade.fromId] || [];
    const newSenderSquad = senderSquad.map(s =>
      s.id === trade.offerId ? { ...s, id: trade.wantId, captain:false, vc:false } : s
    );

    // Update receiver's (my) squad: replace wantId with offerId
    const newMySquad = squad.map(s =>
      s.id === trade.wantId ? { ...s, id: trade.offerId, captain:false, vc:false } : s
    );

    // Write both squads to Firestore atomically (parallel)
    await Promise.all([
      svc_saveSquad(leagueId, trade.fromId, newSenderSquad),
      svc_saveSquad(leagueId, myManager.id, newMySquad),
    ]);

    // Update local state for my squad
    setSquad(newMySquad);

    // Mark trade as accepted + delete it
    await svc_deleteTrade(leagueId, trade.id);
    setPendingTrades(prev => prev.filter(t => t.id !== trade.id));
  }

  function declineTrade(id) {
    setPendingTrades(prev => prev.filter(t => t.id !== id));
    svc_deleteTrade(leagueId, id);
  }

  const selectStyle = {
    background:C.surface2, border:`1px solid ${C.border}`, borderRadius:C.r,
    color:C.ink, padding:"8px 12px", fontSize:12, fontFamily:"inherit", cursor:"pointer",
    WebkitAppearance:"none",
  };

  // Get the other manager's squad for trade "you receive" section
  const theirSquadPlayers = tradeTarget
    ? (allSquads[tradeTarget] || []).map(s => players[s.id]).filter(Boolean)
    : [];

  return (
    <div style={{ padding:"20px 16px 100px" }}>
      <RoundBanner phase={phase} round={round} phaseOverride={phaseOverride} />
      <SectionHead eyebrow="Transfer Market" title="Transactions" />

      <Card style={{ padding:"12px 16px", marginBottom:18,
        background: isLocked?"rgba(220,38,38,0.06)" : isFreeAgency?"rgba(251,191,36,0.06)" : "rgba(22,163,74,0.06)",
        border:`1px solid ${isLocked?C.danger+"33":isFreeAgency?C.warn+"33":C.accent+"33"}` }}>
        <div style={{ fontSize:12, fontWeight:800,
          color:isLocked?C.danger:isFreeAgency?C.warn:C.accent, marginBottom:4 }}>
          {isLocked ? "Market Locked" : isFreeAgency ? "Free Agency — First Come, First Served" : "Waiver Wire Window"}
        </div>
        <div style={{ fontSize:11, color:C.ink2, lineHeight:1.6 }}>
          {isLocked     && `Rosters locked for ${round?.label}. Claims and trades are queued.`}
          {isFreeAgency && `Instant execution. Locks ${fmtIST(round.lockIST)} IST (${fmtCountdown(round.lockIST - new Date())} left).`}
          {isWaiver     && `Submit claims — processed when FA opens at ${fmtIST(round.freeAgencyIST)} IST.`}
        </div>
      </Card>

      <div style={{ display:"flex", gap:6, marginBottom:18 }}>
        {[["waivers", isFreeAgency?"Free Agents":"Waiver Wire"], ["trades","Manager Trades"]].map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)} style={{
            flex:1, padding:"10px", borderRadius:C.r, border:"none", cursor:"pointer",
            fontFamily:"inherit", fontWeight:800, fontSize:12,
            background:tab===id?C.ink:C.surface2, color:tab===id?C.bg:C.ink2,
          }}>{label}</button>
        ))}
      </div>

      {tab === "waivers" && (
        <>
          {myPendingClaims.length > 0 && (
            <div style={{ marginBottom:18 }}>
              <div style={{ fontSize:11, fontWeight:700, color:C.ink3, letterSpacing:0.8,
                textTransform:"uppercase", marginBottom:8 }}>Your Pending Claims</div>
              <Card>
                {myPendingClaims.map((c, i) => {
                  const pin  = players[c.playerId];
                  const pout = players[c.dropId];
                  return (
                    <div key={c.id}>
                      <div style={{ display:"flex", alignItems:"center", padding:"11px 16px", gap:12 }}>
                        <Chip color={C.warn} bg="rgba(251,191,36,0.12)">PENDING</Chip>
                        <div style={{ flex:1, fontSize:12, color:C.ink, minWidth:0,
                          overflow:"hidden", whiteSpace:"nowrap", textOverflow:"ellipsis" }}>
                          <span style={{ color:C.accent }}>{pin?.name||c.playerId}</span>
                          <span style={{ color:C.ink3 }}> in · </span>
                          <span style={{ color:C.danger }}>{pout?.name||c.dropId}</span>
                          <span style={{ color:C.ink3 }}> out</span>
                        </div>
                        <button onClick={async () => {
                            setPendingClaims(prev => prev.filter(x => x.id !== c.id));
                            await svc_deleteClaim(leagueId, c.id);
                          }}
                          style={{ background:"none", border:"none", color:C.ink3, cursor:"pointer", fontSize:14, flexShrink:0 }}>×</button>
                      </div>
                      {i < myPendingClaims.length-1 && <Divider />}
                    </div>
                  );
                })}
              </Card>
            </div>
          )}

          {claimStep && (
            <div style={{ marginBottom:18 }}>
              <div style={{ fontSize:13, fontWeight:800, color:C.ink, marginBottom:10 }}>
                Claiming <span style={{ color:C.accent }}>{players[claimStep]?.name}</span>
                {" "}({players[claimStep]?.pos}) — select a <strong>{players[claimStep]?.pos}</strong> to drop
              </div>
              <Card>
                {mySquadPlayers
                  .filter(p => p.pos === players[claimStep]?.pos)
                  .map((p, i, arr) => (
                    <div key={p.id}>
                      <div onClick={() => { setDropSel(p.id); setPosError(""); }}
                        style={{ display:"flex", alignItems:"center", padding:"11px 16px", gap:12,
                          cursor:"pointer", background:dropSel===p.id?"rgba(220,38,38,0.08)":"transparent" }}>
                        <PosPill pos={p.pos} small />
                        <div style={{ flex:1, minWidth:0 }}>
                          <div style={{ fontSize:12, fontWeight:700, color:C.ink,
                            overflow:"hidden", whiteSpace:"nowrap", textOverflow:"ellipsis" }}>{p.name}</div>
                          <div style={{ fontSize:10, color:C.ink3 }}>{p.country}</div>
                        </div>
                        <div style={{ width:18, height:18, borderRadius:"50%", flexShrink:0,
                          border:`2px solid ${dropSel===p.id?C.danger:C.border}`,
                          background:dropSel===p.id?C.danger:"transparent" }} />
                      </div>
                      {i < arr.length-1 && <Divider />}
                    </div>
                  ))}
              </Card>
              {posError && (
                <div style={{ marginTop:8, padding:"8px 12px", borderRadius:C.r,
                  background:"rgba(220,38,38,0.08)", border:`1px solid ${C.danger}44`,
                  fontSize:11, color:C.danger }}>{posError}</div>
              )}
              <div style={{ display:"flex", gap:8, marginTop:10 }}>
                <Btn variant="ghost" small onClick={() => { setClaimStep(null); setDropSel(null); setPosError(""); }}>Cancel</Btn>
                <Btn disabled={!dropSel} onClick={submitClaim} style={{ flex:1 }}>
                  {isFreeAgency ? "Add Now" : "Queue Claim"}
                </Btn>
              </div>
            </div>
          )}

          {!claimStep && (
            <>
              <div style={{ display:"flex", gap:8, marginBottom:10, flexWrap:"wrap" }}>
                <select value={posF} onChange={e => setPosF(e.target.value)} style={selectStyle}>
                  {["ALL","GK","DEF","MID","FWD"].map(f => <option key={f}>{f}</option>)}
                </select>
              </div>
              <input value={search} onChange={e => setSearch(e.target.value)}
                placeholder="Search players…"
                style={{ width:"100%", boxSizing:"border-box", padding:"10px 14px", borderRadius:C.r,
                  border:`1px solid ${C.border}`, background:C.surface, color:C.ink,
                  fontSize:13, marginBottom:12, outline:"none", fontFamily:"inherit" }}
              />
              {Object.keys(players).length === 0 ? (
                <Card style={{ padding:"30px", textAlign:"center" }}>
                  <div style={{ fontSize:13, color:C.ink3 }}>Loading player pool…</div>
                </Card>
              ) : (
                <Card>
                  {freeAgents.slice(0, 40).map((p, i) => (
                    <div key={p.id}>
                      <div style={{ display:"flex", alignItems:"center", padding:"11px 16px", gap:10 }}>
                        <span style={{ fontSize:14, flexShrink:0 }}>{p.flag||"🏳️"}</span>
                        <PosPill pos={p.pos} small />
                        <div style={{ flex:1, minWidth:0 }}>
                          <div style={{ fontSize:12, fontWeight:700, color:C.ink,
                            overflow:"hidden", whiteSpace:"nowrap", textOverflow:"ellipsis" }}>{p.name}</div>
                          <div style={{ fontSize:10, color:C.ink3 }}>{p.country}</div>
                        </div>
                        <div style={{ fontSize:13, fontWeight:900, color:C.accent, flexShrink:0, marginRight:6 }}>
                          {getPlayerPts(p.id, round?.id, playerStats) ?? "—"}
                        </div>
                        <div onClick={e => { e.stopPropagation(); if (!claimStep) claimPlayer(p.id); }}>
                          <Btn small disabled={!!claimStep} variant={isFreeAgency?"accent":"ghost"}>
                            {isFreeAgency ? "Add" : "Claim"}
                          </Btn>
                        </div>
                      </div>
                      {i < freeAgents.length-1 && <Divider />}
                    </div>
                  ))}
                  {freeAgents.length === 0 && (
                    <div style={{ padding:20, textAlign:"center", color:C.ink3, fontSize:12 }}>No players match your search.</div>
                  )}
                </Card>
              )}
            </>
          )}
        </>
      )}

      {tab === "trades" && (
        <>
          {myIncomingTrades.length > 0 && (
            <div style={{ marginBottom:20 }}>
              <div style={{ fontSize:11, fontWeight:700, color:C.ink3, letterSpacing:0.8,
                textTransform:"uppercase", marginBottom:8 }}>Incoming Offers</div>
              {myIncomingTrades.map(t => {
                const pOff = players[t.offerId];
                const pWnt = players[t.wantId];
                return (
                  <Card key={t.id} style={{ padding:"14px 16px", marginBottom:8 }}>
                    <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:12, flexWrap:"wrap" }}>
                      <Avi name={t.fromName||"?"} size={28} />
                      <div style={{ fontSize:12, fontWeight:700, color:C.ink, flex:1 }}>{t.fromName} sent a trade offer</div>
                      <Chip color={C.warn} bg="rgba(251,191,36,0.12)">PENDING</Chip>
                    </div>
                    <div style={{ display:"flex", alignItems:"center", gap:16, marginBottom:12, flexWrap:"wrap" }}>
                      <div>
                        <div style={{ fontSize:9, color:C.ink3, marginBottom:2 }}>THEY OFFER</div>
                        <div style={{ fontSize:14, fontWeight:800, color:C.accent }}>{pOff?.flag||"🏳️"} {pOff?.name||t.offerId}</div>
                        <div style={{ fontSize:9, color:C.ink3, marginTop:2 }}>{pOff?.pos}</div>
                      </div>
                      <div style={{ fontSize:18, color:C.ink3 }}>⇄</div>
                      <div>
                        <div style={{ fontSize:9, color:C.ink3, marginBottom:2 }}>THEY WANT</div>
                        <div style={{ fontSize:14, fontWeight:800, color:C.danger }}>{pWnt?.flag||"🏳️"} {pWnt?.name||t.wantId}</div>
                        <div style={{ fontSize:9, color:C.ink3, marginTop:2 }}>{pWnt?.pos}</div>
                      </div>
                    </div>
                    <div style={{ display:"flex", gap:8 }}>
                      {/* FIX #6: accept updates Firestore for both managers */}
                      <Btn small variant="accent" onClick={() => acceptTrade(t)} disabled={isLocked}>
                        Accept
                      </Btn>
                      <Btn small variant="ghost" onClick={() => declineTrade(t.id)}>Decline</Btn>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}

          {myOutgoingTrades.length > 0 && (
            <div style={{ marginBottom:20 }}>
              <div style={{ fontSize:11, fontWeight:700, color:C.ink3, letterSpacing:0.8,
                textTransform:"uppercase", marginBottom:8 }}>Outgoing Offers</div>
              {myOutgoingTrades.map(t => {
                const pOff = players[t.offerId];
                const pWnt = players[t.wantId];
                return (
                  <Card key={t.id} style={{ padding:"12px 16px", marginBottom:8 }}>
                    <div style={{ display:"flex", alignItems:"center", gap:10, flexWrap:"wrap" }}>
                      <Avi name={t.toName||"?"} size={26} />
                      <div style={{ flex:1, fontSize:12, color:C.ink, minWidth:0 }}>
                        To <strong>{t.toName}</strong>:{" "}
                        <span style={{ color:C.accent }}>{pOff?.name||t.offerId}</span>{" → "}
                        <span style={{ color:C.danger }}>{pWnt?.name||t.wantId}</span>
                      </div>
                      <Chip color={C.warn} bg="rgba(251,191,36,0.12)">PENDING</Chip>
                      <button onClick={async () => {
                          setPendingTrades(prev => prev.filter(x => x.id !== t.id));
                          await svc_deleteTrade(leagueId, t.id);
                        }}
                        style={{ background:"none", border:"none", color:C.ink3, cursor:"pointer", flexShrink:0 }}>×</button>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}

          <div style={{ fontSize:11, fontWeight:700, color:C.ink3, letterSpacing:0.8,
            textTransform:"uppercase", marginBottom:10 }}>Propose a Trade</div>
          <Card style={{ padding:"16px" }}>
            <div style={{ marginBottom:12 }}>
              <div style={{ fontSize:11, fontWeight:700, color:C.ink3, marginBottom:6 }}>Trade with</div>
              <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
                {managers.filter(m => m.id !== myManager?.id).map(m => (
                  <div key={m.id} onClick={() => { setTradeTarget(m.id); setTradeError(""); setTheirWant(null); }}
                    style={{ padding:"6px 12px", borderRadius:C.r, cursor:"pointer",
                      fontSize:12, fontWeight:700,
                      background:tradeTarget===m.id?C.ink:C.surface2,
                      color:tradeTarget===m.id?C.bg:C.ink2,
                      border:`1px solid ${C.border}` }}>
                    {m.teamName}
                  </div>
                ))}
              </div>
            </div>
            {tradeTarget && (
              <>
                <div style={{ marginBottom:12 }}>
                  <div style={{ fontSize:11, fontWeight:700, color:C.ink3, marginBottom:6 }}>You give</div>
                  <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
                    {mySquadPlayers.map(p => (
                      <div key={p.id} onClick={() => { setMyOffer(p.id); setTradeError(""); setTheirWant(null); }}
                        style={{ padding:"5px 10px", borderRadius:C.r, cursor:"pointer",
                          fontSize:11, fontWeight:700,
                          background:myOffer===p.id?"rgba(220,38,38,0.15)":C.surface2,
                          color:myOffer===p.id?C.danger:C.ink2,
                          border:`1px solid ${myOffer===p.id?C.danger:C.border}` }}>
                        {p.flag||"🏳️"} {p.name} <span style={{ opacity:0.6, fontSize:9 }}>({p.pos})</span>
                      </div>
                    ))}
                  </div>
                </div>
                {/* FIX #7: Show their ACTUAL squad from Firestore */}
                <div style={{ marginBottom:12 }}>
                  <div style={{ fontSize:11, fontWeight:700, color:C.ink3, marginBottom:4 }}>You receive (their squad)</div>
                  {myOffer && (
                    <div style={{ fontSize:10, color:C.ink3, marginBottom:6 }}>
                      Must be a <strong>{players[myOffer]?.pos}</strong> (same position rule)
                    </div>
                  )}
                  <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
                    {theirSquadPlayers
                      .filter(p => !myOffer || p.pos === players[myOffer]?.pos)
                      .map(p => (
                        <div key={p.id} onClick={() => { setTheirWant(p.id); setTradeError(""); }}
                          style={{ padding:"5px 10px", borderRadius:C.r, cursor:"pointer",
                            fontSize:11, fontWeight:700,
                            background:theirWant===p.id?"rgba(22,163,74,0.15)":C.surface2,
                            color:theirWant===p.id?C.accent:C.ink2,
                            border:`1px solid ${theirWant===p.id?C.accent:C.border}` }}>
                          {p.flag||"🏳️"} {p.name} <span style={{ opacity:0.6, fontSize:9 }}>({p.pos})</span>
                        </div>
                      ))}
                    {theirSquadPlayers.length === 0 && (
                      <div style={{ fontSize:11, color:C.ink3 }}>Loading their squad…</div>
                    )}
                  </div>
                </div>
                {tradeError && (
                  <div style={{ marginBottom:10, padding:"8px 12px", borderRadius:C.r,
                    background:"rgba(220,38,38,0.08)", border:`1px solid ${C.danger}44`,
                    fontSize:11, color:C.danger }}>{tradeError}</div>
                )}
                <Btn disabled={!myOffer||!theirWant} onClick={sendTrade} full>
                  Send Trade Offer
                </Btn>
              </>
            )}
          </Card>
        </>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   SCREEN — COMMISSIONER
═══════════════════════════════════════════════════════════════════════════ */
function CommissionerScreen({
  league, setLeague,
  managers, setManagers,
  phaseOverride, setPhaseOverride,
  roundOverride, setRoundOverride,
  squads, setSquads,
  pendingClaims, setPendingClaims,
  pendingTrades, setPendingTrades,
  myManager,
  round, phase,
  leagueId,
  players,            // FIX #2: need players for scoring
  playerStats, setPlayerStats,   // FIX #2
}) {
  const [confirm,       setConfirm]       = useState(null);
  const [scoringStatus, setScoringStatus] = useState("");
  const [scoringRoundId, setScoringRoundId] = useState(round?.id || 1);
  const [scoringLoading, setScoringLoading] = useState(false);

  if (!myManager?.isHost) {
    return (
      <div style={{ padding:"40px 20px", textAlign:"center" }}>
        <div style={{ fontSize:24, marginBottom:12 }}>🔒</div>
        <div style={{ fontSize:16, fontWeight:700, color:C.ink }}>Commissioner Only</div>
        <div style={{ fontSize:12, color:C.ink3, marginTop:8 }}>Only the league host can access this.</div>
      </div>
    );
  }

  // FIX #2 + #8: Run scoring for a round
  async function runScoring(roundId) {
    setScoringLoading(true);
    setScoringStatus("Fetching match stats…");
    try {
      // 1. Fetch stats from API
      const rawStats = await fetchRoundStats(roundId, players, (msg) => setScoringStatus(msg));

      // 2. Calculate points for each stat entry
      const statsWithPts = {};
      for (const [key, stats] of Object.entries(rawStats)) {
        const player = players[stats.playerId];
        if (!player) continue;
        const pts = calcPoints(player.pos, stats);
        statsWithPts[key] = { ...stats, pts };
      }

      // 3. Save all stats to Firestore
      setScoringStatus("Saving stats to Firestore…");
      await svc_savePlayerStats(leagueId, roundId, statsWithPts);

      // 4. Update local playerStats state
      setPlayerStats(prev => ({ ...prev, ...statsWithPts }));

      // FIX #8: Calculate and write round + total points for each manager
      setScoringStatus("Updating manager scores…");
      for (const mgr of managers) {
        const mgrSquad = squads[mgr.id] || [];
        const starters = mgrSquad.filter(s => s.starting);

        let roundPts = 0;
        for (const slot of starters) {
          const key = `${slot.id}_${roundId}`;
          const stats = statsWithPts[key];
          if (!stats) continue;
          const raw = stats.pts || 0;
          roundPts += slot.captain ? raw * 2 : raw;
        }

        const existingRoundPts = mgr.roundPts || {};
        const newRoundPts = { ...existingRoundPts, [roundId]: roundPts };
        const newTotalPts = Object.values(newRoundPts).reduce((a, b) => a + b, 0);

        await svc_updateManager(leagueId, mgr.id, {
          roundPts:  newRoundPts,
          totalPts:  newTotalPts,
        });

        // Persist to dedicated scoring doc too
        await svc_saveManagerPoints(leagueId, mgr.id, roundId, roundPts, newTotalPts);
      }

      setScoringStatus(`✅ Scoring complete for Round ${roundId}!`);
    } catch(e) {
      console.error("Scoring failed:", e);
      setScoringStatus(`❌ Error: ${e.message}`);
    } finally {
      setScoringLoading(false);
    }
  }

  const actions = [
    { id:"fa",     label:"Force Open Free Agency", icon:"⚡", color:C.warn,
      desc:"Override phase to Free Agency now.",
      action:async () => {
        setPhaseOverride("freeagency");
        await svc_updateLeague(leagueId, { phaseOverride: "freeagency" });
      }},
    { id:"lock",   label:"Force Lock Round",        icon:"🔒", color:C.danger,
      desc:"Lock current round immediately.",
      action:async () => {
        setPhaseOverride("locked");
        await svc_updateLeague(leagueId, { phaseOverride: "locked" });
      }},
    { id:"waiver", label:"Force Waiver Window",     icon:"📋", color:C.accent,
      desc:"Open waiver wire window.",
      action:async () => {
        setPhaseOverride("waiver");
        await svc_updateLeague(leagueId, { phaseOverride: "waiver" });
      }},
    { id:"clear",  label:"Clear Phase Override",    icon:"↩️", color:C.ink2,
      desc:"Return to automatic phase.",
      action:async () => {
        setPhaseOverride(null);
        await svc_updateLeague(leagueId, { phaseOverride: null });
      }},
    { id:"adv",    label:"Force Advance Round",     icon:"⏭", color:C.ink,
      desc:"Jump to the next round.",
      action:async () => {
        const idx = ROUNDS.findIndex(r => r.id === round.id);
        const next = idx < ROUNDS.length-1 ? ROUNDS[idx+1] : null;
        if (next) {
          setRoundOverride(next);
          await svc_updateLeague(leagueId, { roundOverride: next.id });
        }
      }},
    { id:"waivers", label:"Process Waivers Now",   icon:"⚙️", color:C.mid,
      desc:"Manually trigger waiver claim processing.",
      action: async () => {
        const sorted = [...pendingClaims].sort((a, b) => {
          const ma = managers.find(m => m.id===a.managerId);
          const mb = managers.find(m => m.id===b.managerId);
          return (ma?.waiverPriority||99) - (mb?.waiverPriority||99);
        });
        const processedManagers = new Set();
        for (const claim of sorted) {
          const mSquad = squads[claim.managerId];
          if (!mSquad) continue;
          if (!mSquad.some(s => s.id === claim.dropId))  continue;
          if (mSquad.some(s => s.id === claim.playerId)) continue;
          const newSquad = mSquad.map(s =>
            s.id === claim.dropId ? {...s, id:claim.playerId, captain:false, vc:false} : s
          );
          setSquads(sq => ({ ...sq, [claim.managerId]: newSquad }));
          await svc_saveSquad(leagueId, claim.managerId, newSquad);
          await svc_deleteClaim(leagueId, claim.id);
          processedManagers.add(claim.managerId);
        }
        setPendingClaims([]);
        // FIX #5: rotate waiver priority after processing — worst record gets best priority
        const sorted_mgrs = [...managers].sort((a, b) => (a.totalPts||0) - (b.totalPts||0));
        for (let i = 0; i < sorted_mgrs.length; i++) {
          await svc_updateManager(leagueId, sorted_mgrs[i].id, { waiverPriority: i + 1 });
        }
      }},
    { id:"resetDraft", label:"Reset Draft",         icon:"🔄", color:C.danger,
      desc:"Clear draft data and return to lobby.",
      action:async () => {
        setLeague(l => ({...l, draftStarted:false, draftComplete:false}));
        await svc_updateLeague(leagueId, { draftStarted:false, draftComplete:false });
        await svc_saveDraftState(leagueId, { picks:[], currentPick:0, complete:false });
      }},
    { id:"resetLeague", label:"Reset League",       icon:"💣", color:C.danger,
      desc:"⚠️ Delete all league data. Cannot be undone.",
      action:async () => {
        setLeague(l => ({...l, draftStarted:false, draftComplete:false}));
        setSquads({});
        setPendingClaims([]);
        setPendingTrades([]);
        setPhaseOverride(null);
        setRoundOverride(null);
        await svc_updateLeague(leagueId, { draftStarted:false, draftComplete:false, phaseOverride:null, roundOverride:null });
      }},
  ];

  return (
    <div style={{ padding:"20px 16px 100px" }}>
      <SectionHead eyebrow="Commissioner Panel" title="Admin Tools" />
      <Card style={{ padding:"12px 16px", marginBottom:20,
        background:"rgba(220,38,38,0.04)", border:`1px solid ${C.danger}33` }}>
        <div style={{ fontSize:12, fontWeight:700, color:C.danger, marginBottom:4 }}>Host Only</div>
        <div style={{ fontSize:11, color:C.ink2 }}>Tools for {league.name}. Use with caution.</div>
      </Card>

      {/* FIX #2 + #8: Scoring panel */}
      <div style={{ marginBottom:20 }}>
        <div style={{ fontSize:11, fontWeight:700, color:C.ink3, letterSpacing:0.8,
          textTransform:"uppercase", marginBottom:10 }}>Run Scoring</div>
        <Card style={{ padding:"16px" }}>
          <div style={{ fontSize:12, color:C.ink2, marginBottom:12, lineHeight:1.6 }}>
            Fetches real match stats from the API, calculates fantasy points for every player, and writes round + total scores for all managers to Firestore.
          </div>
          <div style={{ marginBottom:12 }}>
            <div style={{ fontSize:11, fontWeight:700, color:C.ink3, marginBottom:6 }}>Select Round</div>
            <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
              {ROUNDS.map(r => (
                <div key={r.id} onClick={() => setScoringRoundId(r.id)} style={{
                  padding:"6px 12px", borderRadius:C.r, cursor:"pointer",
                  fontSize:11, fontWeight:700,
                  background:scoringRoundId===r.id?C.accent:C.surface2,
                  color:scoringRoundId===r.id?"#fff":C.ink2,
                  border:`1px solid ${scoringRoundId===r.id?C.accent:C.border}`,
                }}>{r.label}</div>
              ))}
            </div>
          </div>
          {scoringStatus && (
            <div style={{ marginBottom:10, padding:"8px 12px", borderRadius:C.r,
              background: scoringStatus.startsWith("✅") ? "rgba(22,163,74,0.08)" :
                          scoringStatus.startsWith("❌") ? "rgba(220,38,38,0.08)" : "rgba(251,191,36,0.08)",
              border:`1px solid ${scoringStatus.startsWith("✅") ? C.accent+"44" :
                                  scoringStatus.startsWith("❌") ? C.danger+"44" : C.warn+"44"}`,
              fontSize:11, color:C.ink, fontWeight:600 }}>
              {scoringStatus}
            </div>
          )}
          <Btn variant="accent" onClick={() => runScoring(scoringRoundId)} disabled={scoringLoading} full>
            {scoringLoading ? "Running…" : `Run Scoring for Round ${scoringRoundId}`}
          </Btn>
        </Card>
      </div>

      <div style={{ marginBottom:16 }}>
        <div style={{ fontSize:11, fontWeight:700, color:C.ink3, letterSpacing:0.8,
          textTransform:"uppercase", marginBottom:8 }}>Current Status</div>
        <Card style={{ padding:"12px 16px" }}>
          <div style={{ display:"flex", gap:16, flexWrap:"wrap" }}>
            {[
              ["Round",   round?.label],
              ["Phase",   (phaseOverride||phase) + (phaseOverride?" (override)":"")],
              ["Claims",  pendingClaims.length],
              ["Trades",  pendingTrades.filter(t=>t.status==="pending").length],
            ].map(([l,v]) => (
              <div key={l}>
                <div style={{ fontSize:9, color:C.ink3, textTransform:"uppercase", letterSpacing:0.5 }}>{l}</div>
                <div style={{ fontSize:13, fontWeight:800, color:C.ink }}>{v}</div>
              </div>
            ))}
          </div>
        </Card>
      </div>
      <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
        {actions.map(a => (
          <div key={a.id} onClick={() => setConfirm(a)}
            style={{ display:"flex", alignItems:"center", gap:12, padding:"14px 16px",
              background:C.surface, borderRadius:C.r, border:`1px solid ${C.border}`, cursor:"pointer" }}>
            <div style={{ fontSize:20, width:28, textAlign:"center", flexShrink:0 }}>{a.icon}</div>
            <div style={{ flex:1, minWidth:0 }}>
              <div style={{ fontSize:13, fontWeight:700, color:a.color }}>{a.label}</div>
              <div style={{ fontSize:11, color:C.ink3, marginTop:2 }}>{a.desc}</div>
            </div>
            <div style={{ fontSize:14, color:C.ink3, flexShrink:0 }}>›</div>
          </div>
        ))}
      </div>
      {confirm && (
        <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.7)", zIndex:200,
          display:"flex", alignItems:"center", justifyContent:"center", padding:"0 20px" }}
          onClick={() => setConfirm(null)}>
          <div style={{ background:C.surface, borderRadius:C.rLg, padding:"24px 20px",
            width:"100%", maxWidth:360 }}
            onClick={e => e.stopPropagation()}>
            <div style={{ fontSize:22, textAlign:"center", marginBottom:12 }}>{confirm.icon}</div>
            <div style={{ fontSize:16, fontWeight:800, color:confirm.color, textAlign:"center", marginBottom:8 }}>{confirm.label}</div>
            <div style={{ fontSize:12, color:C.ink2, textAlign:"center", marginBottom:20 }}>{confirm.desc}</div>
            <div style={{ display:"flex", gap:10 }}>
              <Btn variant="ghost" onClick={() => setConfirm(null)} style={{ flex:1 }}>Cancel</Btn>
              <Btn variant={confirm.id.includes("reset")?"danger":"primary"}
                onClick={() => { confirm.action(); setConfirm(null); }}
                style={{ flex:1 }}>Confirm</Btn>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   SCREEN — RULES
═══════════════════════════════════════════════════════════════════════════ */
function RulesScreen() {
  const [open, setOpen] = useState(null);
  const sections = [
    { title:"All Players", rows:[
      ["Appearance (up to 60 min)","+1"],["Appearance (60+ min)","+1"],
      ["Assist","+3"],["Yellow Card","-1"],["Red Card","-2"],
      ["Own Goal","-2"],["Winning a Penalty","+2"],["Conceding a Penalty","-1"],
    ]},
    { title:"Goalkeepers", rows:[
      ["Goal Scored","+9"],["Clean Sheet (60+ min)","+5"],
      ["First Goal Conceded","0"],["Each Additional Goal Conceded","-1"],
      ["Penalty Save","+3"],["Every 3 Saves","+1"],
    ]},
    { title:"Defenders", rows:[
      ["Goal Scored","+7"],["Clean Sheet (60+ min)","+5"],
      ["Each Additional Goal Conceded (after 1st)","-1"],
    ]},
    { title:"Midfielders", rows:[
      ["Goal Scored","+6"],["Clean Sheet (60+ min)","+1"],
      ["Every 3 Tackles","+1"],["Every 2 Chances Created","+1"],
    ]},
    { title:"Forwards", rows:[
      ["Goal Scored","+5"],["Every 2 Shots on Target","+1"],
    ]},
    { title:"Captaincy", rows:[
      ["Captain","2× all points"],["Vice-Captain fallback","2× if Captain plays 0 min"],
    ]},
    { title:"GK Bench Rules", rows:[
      ["Starting GK slot","GK only"],["Bench GK (BGK) slot","GK only"],
      ["SUB1 / SUB2 / SUB3","Outfield only"],
      ["Valid GK swap","Starting GK ↔ Bench GK only"],
    ]},
    { title:"Squad Composition", rows:[
      ["Total players","15"],["Goalkeepers","2"],["Defenders","5"],["Midfielders","5"],["Forwards","3"],
    ]},
    { title:"Starting XI", rows:[
      ["Goalkeeper","Exactly 1"],["Defenders","Min 3"],["Midfielders","Min 3"],["Forwards","Min 1"],["Total","11"],
    ]},
    { title:"Transfers", rows:[
      ["Waiver Wire","Claims queued · processed at FA open"],
      ["Free Agency","Instant · first come first served"],
      ["Locked","No lineup / captain / VC changes"],
      ["Position rule","Add/drop must be same position"],
      ["Trade rule","Both players same position"],
    ]},
  ];
  return (
    <div style={{ padding:"20px 16px 100px" }}>
      <SectionHead eyebrow="Game Rules" title="How It Works" />
      {sections.map((sec, i) => (
        <div key={sec.title} style={{ marginBottom:8 }}>
          <div onClick={() => setOpen(open===i?null:i)} style={{
            display:"flex", justifyContent:"space-between", alignItems:"center",
            padding:"14px 16px", background:C.surface,
            borderRadius: open===i ? `${C.r}px ${C.r}px 0 0` : C.r,
            border:`1px solid ${C.border}`, cursor:"pointer",
          }}>
            <span style={{ fontSize:13, fontWeight:800, color:C.ink }}>{sec.title}</span>
            <span style={{ fontSize:12, color:C.ink3, transition:"transform .2s",
              transform:open===i?"rotate(180deg)":"none" }}>▾</span>
          </div>
          {open === i && (
            <Card style={{ borderRadius:`0 0 ${C.r}px ${C.r}px`, borderTop:"none" }}>
              {sec.rows.map(([label, pts], j) => (
                <div key={label}>
                  <div style={{ display:"flex", justifyContent:"space-between",
                    alignItems:"center", padding:"11px 16px" }}>
                    <div style={{ fontSize:12, color:C.ink2 }}>{label}</div>
                    <div style={{ fontSize:13, fontWeight:900,
                      color:pts.startsWith("+")?C.accent:pts.startsWith("-")?C.danger:C.ink2 }}>
                      {pts}
                    </div>
                  </div>
                  {j < sec.rows.length-1 && <Divider />}
                </div>
              ))}
            </Card>
          )}
        </div>
      ))}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   APP HEADER
═══════════════════════════════════════════════════════════════════════════ */
function AppHeader({ league }) {
  return (
    <header style={{
      background:C.surface, borderBottom:`1px solid ${C.border}`,
      padding:"14px 20px", display:"flex", alignItems:"center", gap:12,
      position:"sticky", top:0, zIndex:90,
    }}>
      <div style={{ width:32, height:32, borderRadius:8, background:C.accent,
        display:"flex", alignItems:"center", justifyContent:"center", fontSize:16 }}>⚽</div>
      <div style={{ flex:1, minWidth:0 }}>
        <div style={{ fontSize:15, fontWeight:900, color:C.ink, letterSpacing:-0.3,
          overflow:"hidden", whiteSpace:"nowrap", textOverflow:"ellipsis" }}>
          {league?.name || "World Cup Fantasy"}
        </div>
        <div style={{ fontSize:9, fontWeight:700, color:C.ink3, letterSpacing:1, textTransform:"uppercase" }}>
          WC 2026
        </div>
      </div>
      {league?.code && (
        <div style={{ flexShrink:0, display:"flex", alignItems:"center", gap:6,
          background:C.surface2, borderRadius:C.r, padding:"4px 10px" }}>
          <span style={{ fontSize:9, fontWeight:700, color:C.ink3 }}>CODE</span>
          <span style={{ fontSize:12, fontWeight:900, color:C.ink, letterSpacing:1 }}>{league.code}</span>
        </div>
      )}
    </header>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   ROOT APP
═══════════════════════════════════════════════════════════════════════════ */
export default function App() {
  const [flow, setFlow] = useState("welcome");
  const [myManagerId, setMyManagerId] = useState(null);
  const [league,      setLeague]      = useState(null);
  const [managers,    setManagers]    = useState([]);

  const myManager = useMemo(
    () => managers.find(m => m.id === myManagerId) || null,
    [managers, myManagerId]
  );

  // FIX #7: squads holds ALL managers' squads, subscribed from Firestore
  const [squads,     setSquads]     = useState({});
  const mySquad = useMemo(() => squads[myManagerId] || [], [squads, myManagerId]);
  function setMySquad(fnOrValue) {
    if (!myManagerId) return;
    setSquads(sq => ({
      ...sq,
      [myManagerId]: typeof fnOrValue === "function" ? fnOrValue(sq[myManagerId]||[]) : fnOrValue,
    }));
  }

  // FIX #1: players loaded from API (cached in Firestore)
  const [players,         setPlayers]         = useState({});
  const [playersLoading,  setPlayersLoading]   = useState(false);
  const [playersStatus,   setPlayersStatus]    = useState("");
  const [playerStats,     setPlayerStats]      = useState({});
  const [pendingClaims,   setPendingClaims]    = useState([]);
  const [pendingTrades,   setPendingTrades]    = useState([]);
  const [phaseOverride,   setPhaseOverride]    = useState(null);
  const [roundOverride,   setRoundOverride]    = useState(null);

  const round = useMemo(() => roundOverride || getCurrentRound(), [roundOverride]);
  const phase = useMemo(() => getMarketPhase(round, phaseOverride), [round, phaseOverride]);

  const [tab, setTab] = useState("home");

  // ── Auth init ─────────────────────────────────────────────────────────────
  useEffect(() => {
    const unsub = initAuth((uid) => {
      console.log("Auth ready, uid:", uid);
    });
    return unsub;
  }, []);

 // ── Session restore ───────────────────────────────────────────────────────
  useEffect(() => {
    const { leagueId, managerId } = svc_loadSession();
    if (!leagueId || !managerId) { setFlow("welcome"); return; }

    setMyManagerId(managerId);

    let squadsUnsubRef = null;

    const unsub = svc_subscribeLeague(leagueId, (updatedLeague) => {
      if (!updatedLeague) { svc_clearSession(); setFlow("welcome"); return; }

      setLeague(updatedLeague);
      if (updatedLeague.phaseOverride !== undefined) setPhaseOverride(updatedLeague.phaseOverride);
      if (updatedLeague.roundOverride) {
        setRoundOverride(ROUNDS.find(r => r.id === updatedLeague.roundOverride) || null);
      }

      if (updatedLeague.draftComplete) {
        if (!squadsUnsubRef) {
          squadsUnsubRef = svc_subscribeAllSquads(leagueId, async (allSquads) => {
            // Check if any squad is empty — if so, rebuild from draft picks
            const hasEmptySquads = Object.values(allSquads).some(sq => !sq || sq.length === 0);
            if (hasEmptySquads) {
              // Load draft picks from Firestore and rebuild
              const draftDoc = await import("firebase/firestore").then(({ getDoc, doc }) =>
                getDoc(doc(db, "leagues", leagueId, "draft", "state"))
              );
              if (draftDoc.exists()) {
                const draftData = draftDoc.data();
                const draftPicks = draftData.picks || [];
                if (draftPicks.length > 0) {
                  // Need players to rebuild — wait for players to load
                  const rebuildWithPlayers = (playerMap) => {
                    if (Object.keys(playerMap).length === 0) return;
                    const squadMap = {};
                    // Get managers from allSquads keys + any picks
                    const managerIds = new Set([
                      ...Object.keys(allSquads),
                      ...draftPicks.map(p => p.managerId)
                    ]);
                    managerIds.forEach(mid => { squadMap[mid] = []; });
                    draftPicks.forEach(pk => {
                      if (squadMap[pk.managerId]) squadMap[pk.managerId].push(pk.playerId);
                    });
                    const rebuiltSquads = {};
                    Object.entries(squadMap).forEach(([mid, ids]) => {
                      if (ids.length > 0) {
                        rebuiltSquads[mid] = buildDefaultSquad(ids, playerMap);
                      }
                    });
                    // Save rebuilt squads back to Firestore
                    Object.entries(rebuiltSquads).forEach(([mid, sq]) => {
                      svc_saveSquad(leagueId, mid, sq);
                    });
                    setSquads(prev => ({ ...prev, ...rebuiltSquads }));
                  };

                  // Players may not be loaded yet — poll until ready
                  setPlayers(currentPlayers => {
                    if (Object.keys(currentPlayers).length > 0) {
                      rebuildWithPlayers(currentPlayers);
                    }
                    return currentPlayers;
                  });

                  // Also set up a one-time watcher via the players load effect
                  window._rebuildSquadsWhenPlayersLoad = rebuildWithPlayers;
                }
              }
            }
            setSquads(allSquads);
          });
        }
        setFlow("app");
      }
      else if (updatedLeague.draftStarted) setFlow("draft");
      else setFlow("lobby");
    });

    return () => {
      unsub();
      if (squadsUnsubRef) squadsUnsubRef();
    };
  }, []);

  // ── Real-time subscriptions (lobby + app) ─────────────────────────────────
  useEffect(() => {
    if (!league?.id || (flow !== "app" && flow !== "lobby" && flow !== "draft")) return;

    const unsubManagers = svc_subscribeManagers(league.id, setManagers);

    const unsubLeague = svc_subscribeLeague(league.id, (updatedLeague) => {
      setLeague(updatedLeague);
      if (updatedLeague.draftStarted && !updatedLeague.draftComplete && flow === "lobby") {
        setFlow("draft");
      }
      if (updatedLeague.draftComplete && flow === "draft") {
        setFlow("app");
        setTab("home");
      }
      if (updatedLeague.phaseOverride !== undefined) setPhaseOverride(updatedLeague.phaseOverride);
      if (updatedLeague.roundOverride) {
        setRoundOverride(ROUNDS.find(r => r.id === updatedLeague.roundOverride) || null);
      }
    });

    const unsubClaims = svc_subscribeClaims(league.id, setPendingClaims);
    const unsubTrades = svc_subscribeTrades(league.id, setPendingTrades);

    // FIX #7: Subscribe to ALL managers' squads in real-time
    const unsubAllSquads = svc_subscribeAllSquads(league.id, (allSquads) => {
      setSquads(allSquads);
    });

    return () => {
      unsubManagers();
      unsubLeague();
      unsubClaims();
      unsubTrades();
      unsubAllSquads();
    };
  }, [league?.id, flow]);

  // FIX #1: Load players — try Firestore cache first, then API
  useEffect(() => {
    if (flow !== "app" && flow !== "draft") return;
    if (Object.keys(players).length > 0) return; // already loaded

    async function loadPlayers() {
      setPlayersLoading(true);
      setPlayersStatus("Checking player cache…");

      try {
        // Try Firestore cache first
        if (league?.id) {
          const cached = await svc_loadPlayers(league.id);
          if (cached && Object.keys(cached).length > 100) {
            setPlayers(cached);
            setPlayersLoading(false);
            setPlayersStatus("");
            return;
          }
        }

        // Fetch fresh from API
        setPlayersStatus("Fetching WC 2026 squads…");
        const fetched = await fetchAllWCPlayers((msg) => setPlayersStatus(msg));

        setPlayers(fetched);
        // Rebuild empty squads if draft happened before players loaded
        if (window._rebuildSquadsWhenPlayersLoad) {
          window._rebuildSquadsWhenPlayersLoad(fetched);
          window._rebuildSquadsWhenPlayersLoad = null;
        }

        // Cache in Firestore for other users
        if (league?.id) {
          setPlayersStatus("Caching players…");
          await svc_savePlayers(league.id, fetched);
        }

        setPlayersStatus("");
      } catch(e) {
        console.error("Player load failed:", e);
        setPlayersStatus(`Error loading players: ${e.message}`);
      } finally {
        setPlayersLoading(false);
      }
    }

    loadPlayers();
  }, [flow, league?.id]);

  // FIX #2: Live player stats subscription
  useEffect(() => {
    if (!league?.id || flow !== "app") return;
    const unsub = svc_subscribePlayerStats(league.id, setPlayerStats);
    return unsub;
  }, [league?.id, flow]);

  // ── Auto-process waivers when FA opens ───────────────────────────────────
  useEffect(() => {
    if (!league || flow !== "app") return;
    const interval = setInterval(() => {
      if (phase !== "freeagency") return;
      if (!pendingClaims.length) return;
      const sorted = [...pendingClaims].sort((a, b) => {
        const ma = managers.find(m => m.id === a.managerId);
        const mb = managers.find(m => m.id === b.managerId);
        return (ma?.waiverPriority||99) - (mb?.waiverPriority||99);
      });
      sorted.forEach(claim => {
        setSquads(sq => {
          const mSquad = sq[claim.managerId];
          if (!mSquad) return sq;
          if (!mSquad.some(s => s.id === claim.dropId))  return sq;
          if (mSquad.some(s => s.id === claim.playerId)) return sq;
          return { ...sq, [claim.managerId]: mSquad.map(s =>
            s.id === claim.dropId ? {...s, id:claim.playerId, captain:false, vc:false} : s
          )};
        });
      });
      setPendingClaims([]);
    }, 10_000);
    return () => clearInterval(interval);
  }, [league, flow, phase, pendingClaims, managers]);

  /* ── FLOW HANDLERS ── */
  async function handleCreated(newLeague, managerData) {
    setLeague(newLeague);
    setMyManagerId(managerData.id);
    setFlow("lobby");
  }

  async function handleJoined(newLeague, managerData) {
    setLeague(newLeague);
    setMyManagerId(managerData.id);
    setFlow("lobby");
  }

  async function handleToggleReady() {
    if (!myManager) return;
    const newReady = !myManager.isReady;
    await svc_updateManager(league.id, myManagerId, { isReady: newReady });
  }

async function handleStartDraft() {
  const shuffled = [...managers].sort(() => Math.random() - 0.5);
  const draftOrder = shuffled.map(m => m.id);
  for (let i = 0; i < shuffled.length; i++) {
    await svc_updateManager(league.id, shuffled[i].id, { waiverPriority: i + 1 });
  }
  await svc_updateLeague(league.id, { draftStarted: true, draftOrder });
  setLeague(l => ({...l, draftStarted: true, draftOrder}));
  setFlow("draft");
}

  async function handleDraftComplete(draftSquads) {
    setSquads(prev => ({...prev, ...draftSquads}));
    setLeague(l => ({...l, draftComplete:true}));
    await svc_updateLeague(league.id, { draftComplete: true });
    for (const [mid, squad] of Object.entries(draftSquads)) {
      await svc_saveSquad(league.id, mid, squad);
    }
    setFlow("app");
    setTab("home");
  }

  // Player loading overlay
  const showPlayerLoadingBanner = playersLoading && playersStatus;

  const TABS = [
    { id:"home",   label:"Home"    },
    { id:"points", label:"Points"  },
    { id:"pick",   label:"My Team" },
    { id:"txns",   label:"Moves"   },
    { id:"rules",  label:"Rules"   },
    ...(myManager?.isHost ? [{ id:"admin", label:"Admin" }] : []),
  ];

  if (flow === "loading") return (
    <div style={{ minHeight:"100vh", background:C.bg, display:"flex",
      flexDirection:"column", alignItems:"center", justifyContent:"center", gap:16 }}>
      <div style={{ width:48, height:48, borderRadius:12, background:C.accent,
        display:"flex", alignItems:"center", justifyContent:"center", fontSize:24 }}>⚽</div>
      <div style={{ fontSize:14, fontWeight:700, color:C.ink3 }}>Rejoining league…</div>
    </div>
  );

  if (flow === "welcome") return <WelcomeScreen onFlow={setFlow} />;
  if (flow === "create")  return <CreateLeagueScreen onBack={() => setFlow("welcome")} onCreated={handleCreated} />;
  if (flow === "join")    return <JoinLeagueScreen   onBack={() => setFlow("welcome")} onJoined={handleJoined} />;

  if (flow === "lobby") return (
    <DraftLobbyScreen
      league={league}
      managers={managers}
      myManager={myManager}
      onStartDraft={handleStartDraft}
      onToggleReady={handleToggleReady}
    />
  );

  if (flow === "draft") return (
    <div style={{ background:C.bg, minHeight:"100vh",
      fontFamily:"'Inter',system-ui,-apple-system,sans-serif", color:C.ink }}>
      <AppHeader league={league} />
      {showPlayerLoadingBanner && (
        <div style={{ padding:"12px 20px", background:C.accentDim,
          borderBottom:`1px solid ${C.accent}33`, textAlign:"center" }}>
          <span style={{ fontSize:12, fontWeight:700, color:C.accent }}>⏳ {playersStatus}</span>
        </div>
      )}
      <main style={{ maxWidth:640, margin:"0 auto" }}>
        <DraftRoomScreen
          league={league}
          managers={managers}
          myManager={myManager}
          players={players}
          onDraftComplete={handleDraftComplete}
        />
      </main>
    </div>
  );

  const sharedProps = { round, phase, phaseOverride };

  return (
    <div style={{ background:C.bg, minHeight:"100vh",
      fontFamily:"'Inter',system-ui,-apple-system,sans-serif", color:C.ink }}>
      <AppHeader league={league} />

      {/* Player loading banner */}
      {showPlayerLoadingBanner && (
        <div style={{ padding:"10px 20px", background:C.accentDim,
          borderBottom:`1px solid ${C.accent}33`, textAlign:"center" }}>
          <span style={{ fontSize:11, fontWeight:700, color:C.accent }}>⏳ {playersStatus}</span>
        </div>
      )}

      <main style={{
        maxWidth:640, margin:"0 auto",
        paddingBottom:"calc(80px + env(safe-area-inset-bottom, 0px))",
      }}>
        {tab === "home" && (
          <HomeScreen league={league} managers={managers} myManager={myManager} {...sharedProps} />
        )}
        {tab === "points" && (
          <PointsScreen squad={mySquad} players={players} playerStats={playerStats}
            myManager={myManager} {...sharedProps} />
        )}
        {tab === "pick" && (
          <PickTeamScreen squad={mySquad} setSquad={setMySquad}
            players={players} playerStats={playerStats}
            league={league} myManager={myManager} {...sharedProps} />
        )}
        {tab === "txns" && (
          <TransactionsScreen
            squad={mySquad} setSquad={setMySquad}
            managers={managers} myManager={myManager}
            players={players} playerStats={playerStats}
            pendingClaims={pendingClaims} setPendingClaims={setPendingClaims}
            pendingTrades={pendingTrades} setPendingTrades={setPendingTrades}
            leagueId={league?.id}
            allSquads={squads}
            {...sharedProps} />
        )}
        {tab === "rules" && <RulesScreen />}
        {tab === "admin" && (
          <CommissionerScreen
            league={league} setLeague={setLeague}
            managers={managers} setManagers={setManagers}
            squads={squads} setSquads={setSquads}
            pendingClaims={pendingClaims} setPendingClaims={setPendingClaims}
            pendingTrades={pendingTrades} setPendingTrades={setPendingTrades}
            phaseOverride={phaseOverride} setPhaseOverride={setPhaseOverride}
            roundOverride={roundOverride} setRoundOverride={setRoundOverride}
            myManager={myManager} leagueId={league?.id}
            players={players}
            playerStats={playerStats} setPlayerStats={setPlayerStats}
            {...sharedProps} />
        )}
      </main>

      <nav style={{
        position:"fixed", bottom:0, left:0, right:0,
        background:C.surface, borderTop:`1px solid ${C.border}`,
        display:"flex", maxWidth:640, margin:"0 auto", zIndex:100,
        paddingBottom:"env(safe-area-inset-bottom, 0px)",
      }}>
        {TABS.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)} style={{
            flex:1, padding:"8px 4px 10px", border:"none", background:"none",
            cursor:"pointer", fontFamily:"inherit",
            display:"flex", flexDirection:"column", alignItems:"center", gap:3,
            WebkitTapHighlightColor:"transparent",
          }}>
            <span style={{ fontSize:9, fontWeight:900, letterSpacing:0.5,
              textTransform:"uppercase", color:tab===t.id?C.accent:C.ink3 }}>{t.label}</span>
            {tab === t.id && <div style={{ width:16, height:2, borderRadius:1, background:C.accent }} />}
          </button>
        ))}
      </nav>

      <style>{`
        * { box-sizing: border-box; }
        body { margin: 0; overscroll-behavior-y: contain; }
        ::-webkit-scrollbar { width:4px; height:4px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: ${C.border}; border-radius:2px; }
        input::placeholder { color: ${C.ink3}; }
        select option { background: ${C.surface}; }
        input[type="date"], input[type="time"] { color-scheme: light; }
        @media (max-width: 640px) {
          html, body { overflow-x: hidden; }
        }
      `}</style>
    </div>
  );
}