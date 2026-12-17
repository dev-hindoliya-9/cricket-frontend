import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";

// Vercel -> Settings -> Environment Variables mein VITE_API_URL set karein (no trailing slash)
// Ya app ke top "Backend URL" box mein seedha paste karke Save dabayein.
const ENV_API_URL = (import.meta.env.VITE_API_URL || "").trim().replace(/\/+$/, "");
const STORAGE_URL_KEY = "cricket_v3_api_url";

const DEFAULT_LEAGUES = [
  "T20I", "IPL", "BBL", "PSL", "ILT20", "SA20", "CPL", "LPL", "WPL", "WBBL",
];
const WOMEN_ONLY_LEAGUES = new Set(["WPL", "WBBL"]);
const MEN_ONLY_LEAGUES = new Set(["IPL", "BBL", "PSL", "ILT20", "SA20", "CPL", "LPL"]);

const FALLBACK_TEAMS = {
  "T20I|0": ["India", "Australia", "England", "Pakistan", "South Africa", "New Zealand"],
  "T20I|1": ["India", "Australia", "England", "South Africa", "New Zealand"],
  "IPL|0": ["Mumbai Indians", "Chennai Super Kings", "Royal Challengers Bengaluru", "Kolkata Knight Riders"],
  "BBL|0": ["Brisbane Heat", "Hobart Hurricanes", "Perth Scorchers", "Sydney Sixers"],
  "ILT20|0": ["MI Emirates", "Dubai Capitals", "Gulf Giants", "Abu Dhabi Knight Riders"],
  "WPL|1": ["Mumbai Indians", "Delhi Capitals", "Royal Challengers Bengaluru"],
  "WBBL|1": ["Brisbane Heat", "Hobart Hurricanes", "Sydney Sixers"],
};
const FALLBACK_CITIES = ["Mumbai", "Dubai", "Hobart", "Brisbane", "Melbourne", "London", "Sharjah"];

function cleanUrl(raw) {
  return (raw || "").trim().replace(/\/+$/, "");
}

function parseOversInput(raw) {
  const s = String(raw ?? "").trim();
  if (!s) return { balls: 0, str: "0.0", num: 0.0 };
  const parts = s.split(".");
  const whole = Math.max(0, parseInt(parts[0], 10) || 0);
  const sub = parts[1] !== undefined ? Math.max(0, parseInt(parts[1], 10) || 0) : 0;
  const totalBalls = Math.min(120, whole * 6 + sub);
  const ov = Math.floor(totalBalls / 6);
  const bl = totalBalls % 6;
  const str = `${ov}.${bl}`;
  return { balls: totalBalls, str, num: parseFloat(str) };
}

function ballsToOversStr(totalBalls) {
  const clamped = Math.min(120, Math.max(0, totalBalls));
  return `${Math.floor(clamped / 6)}.${clamped % 6}`;
}

function cleanIntInput(raw) {
  if (raw === "" || raw === null || raw === undefined) return "";
  const cleaned = String(raw).replace(/[^\d]/g, "");
  if (!cleaned) return "";
  return String(parseInt(cleaned, 10));
}

function optionalNum(raw) {
  if (raw === "" || raw === null || raw === undefined) return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function getBadgeStyle(badge) {
  if (badge === "HIGH CONFIDENCE") return { bg: "rgba(16,185,129,0.16)", border: "#10b981", color: "#6ee7b7" };
  if (badge === "WAIT / COIN-FLIP") return { bg: "rgba(245,158,11,0.16)", border: "#f59e0b", color: "#fcd34d" };
  return { bg: "rgba(56,189,248,0.16)", border: "#38bdf8", color: "#7dd3fc" };
}

function getDewStyle(risk) {
  if (risk === "HIGH DEW ALERT") return { bg: "rgba(239,68,68,0.15)", border: "#ef4444", color: "#fca5a5" };
  if (risk === "LIGHT DEW POSSIBLE") return { bg: "rgba(245,158,11,0.15)", border: "#f59e0b", color: "#fcd34d" };
  return { bg: "rgba(16,185,129,0.15)", border: "#10b981", color: "#6ee7b7" };
}

async function fetchJsonWithTimeout(url, options = {}, timeoutMs = 75000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    const text = await res.text();
    let data = {};
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = { detail: text || `HTTP ${res.status}` };
    }
    if (!res.ok) {
      throw new Error(data.detail || `Server error (${res.status})`);
    }
    return data;
  } catch (err) {
    if (err.name === "AbortError") {
      throw new Error("Request timeout (75s). Render server wake up ho raha hoga — 10s baad retry karein.");
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

// ---------- Searchable Select Component ----------
function SearchableSelect({ label, value, onChange, options, placeholder }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(value || "");
  const wrapRef = useRef(null);

  useEffect(() => {
    setQuery(value || "");
  }, [value]);

  useEffect(() => {
    function handleOutside(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
        setQuery(value || "");
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [value]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q ? options.filter((opt) => opt.toLowerCase().includes(q)) : options;
    return list.slice(0, 80);
  }, [options, query]);

  const exactMatch = options.some((o) => o.toLowerCase() === query.trim().toLowerCase());

  function pick(val) {
    onChange(val);
    setQuery(val);
    setOpen(false);
  }

  return (
    <div className="field" ref={wrapRef}>
      <label className="label">{label}</label>
      <div className="combo-wrap">
        <input
          className="input combo-input"
          type="text"
          value={query}
          placeholder={placeholder}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!open) setOpen(true);
          }}
        />
        {query && (
          <button
            type="button"
            className="combo-clear"
            aria-label="Clear"
            onMouseDown={(e) => {
              e.preventDefault();
              onChange("");
              setQuery("");
              setOpen(true);
            }}
          >
            x
          </button>
        )}
        {open && (
          <div className="combo-menu">
            {filtered.map((opt) => (
              <div
                key={opt}
                className={`combo-item ${opt === value ? "active" : ""}`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  pick(opt);
                }}
              >
                {opt}
              </div>
            ))}
            {query.trim() && !exactMatch && (
              <div
                className="combo-item combo-custom"
                onMouseDown={(e) => {
                  e.preventDefault();
                  pick(query.trim());
                }}
              >
                Use custom: &quot;{query.trim()}&quot;
              </div>
            )}
            {filtered.length === 0 && !query.trim() && (
              <div className="combo-empty">No options loaded</div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ---------- Odds & +EV% Calculator ----------
function OddsEdgeCalculator({ sideA, sideB, probAPct, probBPct, oddsA, oddsB, onOddsAChange, onOddsBChange }) {
  function calcSide(modelPct, oddsRaw) {
    const odds = parseFloat(oddsRaw);
    if (!Number.isFinite(odds) || odds <= 1.0) return null;
    const impliedPct = 100 / odds;
    const edgePct = modelPct - impliedPct;
    const evPct = ((modelPct / 100) * odds - 1) * 100;
    let tag = "SKIP";
    let tone = "neg";
    if (evPct >= 4) {
      tag = "VALUE (+EV)";
      tone = "pos";
    } else if (evPct >= 0) {
      tag = "MARGINAL";
      tone = "mid";
    }
    return { odds, impliedPct, edgePct, evPct, tag, tone };
  }

  const a = calcSide(probAPct, oddsA);
  const b = calcSide(probBPct, oddsB);
  const overround = a && b ? (1 / a.odds + 1 / b.odds - 1) * 100 : null;

  return (
    <div className="odds-box">
      <div className="odds-head">
        <span>Decimal Odds &amp; Value Edge (+EV%)</span>
        {overround !== null && (
          <span className="odds-vig">
            Market Margin: {overround.toFixed(1)}%
          </span>
        )}
      </div>

      <div className="grid-2">
        <div className="odds-card">
          <div className="odds-team">{sideA}</div>
          <div className="odds-input-row">
            <input
              className="input"
              type="number"
              step="0.01"
              min="1.01"
              placeholder="e.g. 1.85"
              value={oddsA}
              onChange={(e) => onOddsAChange(e.target.value)}
            />
            <span className="odds-model">Model {probAPct.toFixed(1)}%</span>
          </div>
          {a && (
            <div className="odds-metrics">
              <div><span>Implied:</span> <b>{a.impliedPct.toFixed(1)}%</b></div>
              <div>
                <span>Edge Gap:</span>{" "}
                <b className={a.edgePct >= 0 ? "txt-pos" : "txt-neg"}>
                  {a.edgePct >= 0 ? "+" : ""}{a.edgePct.toFixed(1)}%
                </b>
              </div>
              <div>
                <span>EV:</span>{" "}
                <b className={a.evPct >= 0 ? "txt-pos" : "txt-neg"}>
                  {a.evPct >= 0 ? "+" : ""}{a.evPct.toFixed(1)}%
                </b>
              </div>
              <span className={`ev-pill ev-${a.tone}`}>{a.tag}</span>
            </div>
          )}
        </div>

        <div className="odds-card">
          <div className="odds-team">{sideB}</div>
          <div className="odds-input-row">
            <input
              className="input"
              type="number"
              step="0.01"
              min="1.01"
              placeholder="e.g. 2.10"
              value={oddsB}
              onChange={(e) => onOddsBChange(e.target.value)}
            />
            <span className="odds-model">Model {probBPct.toFixed(1)}%</span>
          </div>
          {b && (
            <div className="odds-metrics">
              <div><span>Implied:</span> <b>{b.impliedPct.toFixed(1)}%</b></div>
              <div>
                <span>Edge Gap:</span>{" "}
                <b className={b.edgePct >= 0 ? "txt-pos" : "txt-neg"}>
                  {b.edgePct >= 0 ? "+" : ""}{b.edgePct.toFixed(1)}%
                </b>
              </div>
              <div>
                <span>EV:</span>{" "}
                <b className={b.evPct >= 0 ? "txt-pos" : "txt-neg"}>
                  {b.evPct >= 0 ? "+" : ""}{b.evPct.toFixed(1)}%
                </b>
              </div>
              <span className={`ev-pill ev-${b.tone}`}>{b.tag}</span>
            </div>
          )}
        </div>
      </div>

      <div className="odds-note">
        Edge Gap = Model% - Implied% &nbsp;|&nbsp; EV% = (Model Prob x Odds - 1) x 100.
        Value Zone sirf tab consider karein jab EV &gt;= +4% aur match coin-flip/unknown warning mein na ho.
      </div>
    </div>
  );
}

// ---------- Main App ----------
export default function App() {
  // Backend URL setup
  const [apiUrl, setApiUrl] = useState(() => {
    try {
      return cleanUrl(localStorage.getItem(STORAGE_URL_KEY) || ENV_API_URL || "");
    } catch {
      return ENV_API_URL || "";
    }
  });
  const [apiDraft, setApiDraft] = useState(apiUrl);
  const [showApiBox, setShowApiBox] = useState(!apiUrl);

  // Meta state
  const [meta, setMeta] = useState(null);
  const [metaStatus, setMetaStatus] = useState("idle"); // idle | loading | ready | error
  const [metaError, setMetaError] = useState("");

  // Active tab + shared League/Gender
  const [tab, setTab] = useState("chase"); // prematch | first | chase
  const [league, setLeague] = useState("ILT20");
  const [isWomen, setIsWomen] = useState(0);

  // Form states
  const [pm, setPm] = useState({
    team1: "MI Emirates",
    team2: "Dubai Capitals",
    city: "Dubai",
    tossSide: "team1",
    tossDecision: "field",
  });
  const [f1, setF1] = useState({
    battingTeam: "MI Emirates",
    bowlingTeam: "Dubai Capitals",
    city: "Dubai",
    currentScore: "56",
    overs: "6.0",
    wicketsOut: "1",
    runsLast12: "",
    runsLast18: "",
    wktsLast12: "",
  });
  const [ch, setCh] = useState({
    battingTeam: "MI Emirates",
    bowlingTeam: "Dubai Capitals",
    city: "Dubai",
    targetRuns: "157",
    currentScore: "42",
    overs: "6.0",
    wicketsOut: "2",
    runsLast12: "",
    runsLast18: "",
    wktsLast12: "",
  });

  // Odds states
  const [pmOdds, setPmOdds] = useState({ a: "", b: "" });
  const [chOdds, setChOdds] = useState({ a: "", b: "" });

  // Results (each stores { data, signature })
  const [pmRes, setPmRes] = useState(null);
  const [f1Res, setF1Res] = useState(null);
  const [chRes, setChRes] = useState(null);
  const [predLoading, setPredLoading] = useState(false);
  const [predError, setPredError] = useState("");

  // Weather / Dew state
  const [weatherRes, setWeatherRes] = useState(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState("");

  // Cold-start elapsed seconds tracker
  const anyLoading = metaStatus === "loading" || predLoading || weatherLoading;
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    if (!anyLoading) {
      setElapsedSec(0);
      return;
    }
    const id = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [anyLoading]);

  // Derived league & dropdown options
  const leagues = meta?.leagues?.length ? meta.leagues : DEFAULT_LEAGUES;
  const leagueKey = `${league}|${isWomen}`;

  const teamOptions = useMemo(() => {
    const tbl = meta?.teams_by_league || FALLBACK_TEAMS;
    if (tbl[leagueKey]?.length) return tbl[leagueKey];
    const merged = new Set();
    Object.values(tbl).forEach((arr) => (arr || []).forEach((t) => merged.add(t)));
    return Array.from(merged).sort();
  }, [meta, leagueKey]);

  const cityOptions = useMemo(() => {
    const cbl = meta?.cities_by_league;
    if (cbl?.[leagueKey]?.length) return cbl[leagueKey];
    if (cbl) {
      const merged = new Set();
      Object.values(cbl).forEach((arr) => (arr || []).forEach((c) => merged.add(c)));
      if (merged.size > 0) return Array.from(merged).sort();
    }
    return FALLBACK_CITIES;
  }, [meta, leagueKey]);

  const activeCity = tab === "prematch" ? pm.city : tab === "first" ? f1.city : ch.city;

  // Load /meta from backend
  const loadMeta = useCallback(async (targetUrl) => {
    const base = cleanUrl(targetUrl);
    if (!base) {
      setMetaStatus("idle");
      return;
    }
    setMetaStatus("loading");
    setMetaError("");
    try {
      const data = await fetchJsonWithTimeout(`${base}/meta`, {}, 75000);
      setMeta(data);
      setMetaStatus("ready");
    } catch (err) {
      setMetaError(err.message || "Backend connect nahi hua");
      setMetaStatus("error");
    }
  }, []);

  useEffect(() => {
    if (apiUrl) loadMeta(apiUrl);
  }, [apiUrl, loadMeta]);

  // Auto-sync gender + smart default teams when league/gender switches
  function syncTeamsForLeague(nextLg, nextG) {
    const tbl = meta?.teams_by_league || FALLBACK_TEAMS;
    const cbl = meta?.cities_by_league || {};
    const list = tbl[`${nextLg}|${nextG}`] || [];
    const cities = cbl[`${nextLg}|${nextG}`] || [];
    if (list.length >= 2) {
      const tA = list[0];
      const tB = list[1];
      const ct = cities[0] || "";
      setPm((prev) =>
        list.includes(prev.team1) && list.includes(prev.team2)
          ? prev
          : { ...prev, team1: tA, team2: tB, city: ct || prev.city }
      );
      setF1((prev) =>
        list.includes(prev.battingTeam) && list.includes(prev.bowlingTeam)
          ? prev
          : { ...prev, battingTeam: tA, bowlingTeam: tB, city: ct || prev.city }
      );
      setCh((prev) =>
        list.includes(prev.battingTeam) && list.includes(prev.bowlingTeam)
          ? prev
          : { ...prev, battingTeam: tA, bowlingTeam: tB, city: ct || prev.city }
      );
    }
  }

  function handleLeagueChange(nextLg) {
    let nextG = isWomen;
    if (WOMEN_ONLY_LEAGUES.has(nextLg)) nextG = 1;
    else if (MEN_ONLY_LEAGUES.has(nextLg)) nextG = 0;
    setLeague(nextLg);
    setIsWomen(nextG);
    syncTeamsForLeague(nextLg, nextG);
  }

  function handleGenderChange(nextG) {
    if (WOMEN_ONLY_LEAGUES.has(league) && nextG === 0) return;
    if (MEN_ONLY_LEAGUES.has(league) && nextG === 1) return;
    setIsWomen(nextG);
    syncTeamsForLeague(league, nextG);
  }

  function saveApiUrl(e) {
    e.preventDefault();
    const cleaned = cleanUrl(apiDraft);
    setApiUrl(cleaned);
    setApiDraft(cleaned);
    try {
      localStorage.setItem(STORAGE_URL_KEY, cleaned);
    } catch {
      // ignore storage quota errors
    }
    if (cleaned) {
      setShowApiBox(false);
    }
  }

  // Input signatures for Stale-Input Warning
  const pmSig = useMemo(
    () =>
      JSON.stringify({
        apiUrl, league, isWomen,
        t1: pm.team1.trim(), t2: pm.team2.trim(), city: pm.city.trim(),
        tossSide: pm.tossSide, tossDec: pm.tossDecision,
      }),
    [apiUrl, league, isWomen, pm]
  );

  const f1Sig = useMemo(
    () =>
      JSON.stringify({
        apiUrl, league, isWomen,
        bat: f1.battingTeam.trim(), bowl: f1.bowlingTeam.trim(), city: f1.city.trim(),
        score: cleanIntInput(f1.currentScore), overs: parseOversInput(f1.overs).str,
        wkts: cleanIntInput(f1.wicketsOut),
        r12: f1.runsLast12.trim(), r18: f1.runsLast18.trim(), w12: f1.wktsLast12.trim(),
      }),
    [apiUrl, league, isWomen, f1]
  );

  const chSig = useMemo(
    () =>
      JSON.stringify({
        apiUrl, league, isWomen,
        bat: ch.battingTeam.trim(), bowl: ch.bowlingTeam.trim(), city: ch.city.trim(),
        target: cleanIntInput(ch.targetRuns), score: cleanIntInput(ch.currentScore),
        overs: parseOversInput(ch.overs).str, wkts: cleanIntInput(ch.wicketsOut),
        r12: ch.runsLast12.trim(), r18: ch.runsLast18.trim(), w12: ch.wktsLast12.trim(),
      }),
    [apiUrl, league, isWomen, ch]
  );

  const isPmStale = Boolean(pmRes && pmRes.signature !== pmSig);
  const isF1Stale = Boolean(f1Res && f1Res.signature !== f1Sig);
  const isChStale = Boolean(chRes && chRes.signature !== chSig);

  // Quick live ball update helper
  function applyQuickBall(targetTab, runsAdd, isWicket) {
    const setter = targetTab === "first" ? setF1 : setCh;
    setter((prev) => {
      const ov = parseOversInput(prev.overs);
      const nextBalls = Math.min(120, ov.balls + 1);
      const nextScore = (parseInt(cleanIntInput(prev.currentScore) || "0", 10) || 0) + runsAdd;
      const nextWkts = Math.min(
        10,
        (parseInt(cleanIntInput(prev.wicketsOut) || "0", 10) || 0) + (isWicket ? 1 : 0)
      );
      return {
        ...prev,
        currentScore: String(nextScore),
        overs: ballsToOversStr(nextBalls),
        wicketsOut: String(nextWkts),
      };
    });
  }

  // Predict handler
  async function handlePredict(e) {
    e.preventDefault();
    setPredError("");
    if (!apiUrl) {
      setShowApiBox(true);
      setPredError("Pehle apna Render Backend URL enter karke Save dabayein.");
      return;
    }

    setPredLoading(true);
    try {
      if (tab === "prematch") {
        if (!pm.team1.trim() || !pm.team2.trim() || !pm.city.trim()) {
          throw new Error("Team 1, Team 2, aur City zaroori hain.");
        }
        if (pm.team1.trim().toLowerCase() === pm.team2.trim().toLowerCase()) {
          throw new Error("Dono teams alag select karein.");
        }
        const tossWinner = pm.tossSide === "team1" ? pm.team1.trim() : pm.team2.trim();
        const data = await fetchJsonWithTimeout(`${apiUrl}/predict/prematch`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            team1: pm.team1.trim(),
            team2: pm.team2.trim(),
            city: pm.city.trim(),
            toss_winner: tossWinner,
            toss_decision: pm.tossDecision,
            league,
            is_women: isWomen,
          }),
        });
        setPmRes({ data, signature: pmSig });
      } else if (tab === "first") {
        if (!f1.battingTeam.trim() || !f1.bowlingTeam.trim() || !f1.city.trim()) {
          throw new Error("Batting team, Bowling team, aur City zaroori hain.");
        }
        if (f1.battingTeam.trim().toLowerCase() === f1.bowlingTeam.trim().toLowerCase()) {
          throw new Error("Dono teams alag select karein.");
        }
        const ov = parseOversInput(f1.overs);
        const scoreVal = parseInt(cleanIntInput(f1.currentScore) || "0", 10);
        const wktVal = Math.min(10, Math.max(0, parseInt(cleanIntInput(f1.wicketsOut) || "0", 10)));
        setF1((prev) => ({ ...prev, currentScore: String(scoreVal), overs: ov.str, wicketsOut: String(wktVal) }));

        const data = await fetchJsonWithTimeout(`${apiUrl}/predict/first-innings`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            batting_team: f1.battingTeam.trim(),
            bowling_team: f1.bowlingTeam.trim(),
            city: f1.city.trim(),
            current_score: scoreVal,
            overs: ov.num,
            wickets_out: wktVal,
            league,
            is_women: isWomen,
            runs_last_12: optionalNum(f1.runsLast12),
            runs_last_18: optionalNum(f1.runsLast18),
            wkts_last_12: optionalNum(f1.wktsLast12),
          }),
        });
        setF1Res({ data, signature: f1Sig });
      } else {
        if (!ch.battingTeam.trim() || !ch.bowlingTeam.trim() || !ch.city.trim()) {
          throw new Error("Chasing team, Bowling team, aur City zaroori hain.");
        }
        if (ch.battingTeam.trim().toLowerCase() === ch.bowlingTeam.trim().toLowerCase()) {
          throw new Error("Dono teams alag select karein.");
        }
        const targetVal = Math.max(1, parseInt(cleanIntInput(ch.targetRuns) || "0", 10));
        const scoreVal = parseInt(cleanIntInput(ch.currentScore) || "0", 10);
        const ov = parseOversInput(ch.overs);
        const wktVal = Math.min(10, Math.max(0, parseInt(cleanIntInput(ch.wicketsOut) || "0", 10)));
        setCh((prev) => ({
          ...prev,
          targetRuns: String(targetVal),
          currentScore: String(scoreVal),
          overs: ov.str,
          wicketsOut: String(wktVal),
        }));

        const data = await fetchJsonWithTimeout(`${apiUrl}/predict/chase`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            batting_team: ch.battingTeam.trim(),
            bowling_team: ch.bowlingTeam.trim(),
            city: ch.city.trim(),
            target_runs: targetVal,
            current_score: scoreVal,
            overs: ov.num,
            wickets_out: wktVal,
            league,
            is_women: isWomen,
            runs_last_12: optionalNum(ch.runsLast12),
            runs_last_18: optionalNum(ch.runsLast18),
            wkts_last_12: optionalNum(ch.wktsLast12),
          }),
        });
        setChRes({ data, signature: chSig });
      }
    } catch (err) {
      setPredError(err.message || "Prediction fail ho gayi.");
    } finally {
      setPredLoading(false);
    }
  }

  // Weather / Dew fetch
  async function handleWeatherCheck() {
    setWeatherError("");
    if (!apiUrl) {
      setShowApiBox(true);
      setWeatherError("Pehle Backend URL save karein.");
      return;
    }
    const ct = activeCity.trim();
    if (!ct || ct.length < 2) {
      setWeatherError("Pehle valid City select karein.");
      return;
    }
    setWeatherLoading(true);
    try {
      const data = await fetchJsonWithTimeout(
        `${apiUrl}/weather?city=${encodeURIComponent(ct)}`,
        {},
        45000
      );
      setWeatherRes(data);
    } catch (err) {
      setWeatherError(err.message || "Weather fetch nahi hua.");
    } finally {
      setWeatherLoading(false);
    }
  }

  const genderLockedWomen = WOMEN_ONLY_LEAGUES.has(league);
  const genderLockedMen = MEN_ONLY_LEAGUES.has(league);

  return (
    <div className="app-shell">
      <style>{APP_STYLES}</style>

      <div className="container">
        {/* Header */}
        <header className="header">
          <div>
            <h1>Cricket Predictor <span className="ver-pill">v3 XGB</span></h1>
            <p className="subtitle">
              10-League Multi-Gender ML &middot; Elo + Momentum + Live Dew Index
            </p>
          </div>
          <div className="header-right">
            <span className={`conn-dot ${metaStatus === "ready" ? "ok" : metaStatus === "error" ? "err" : "wait"}`}>
              {metaStatus === "ready"
                ? "API Live"
                : metaStatus === "loading"
                ? "Connecting..."
                : metaStatus === "error"
                ? "API Error"
                : "No URL"}
            </span>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => setShowApiBox((v) => !v)}
            >
              {showApiBox ? "Hide URL" : "API URL"}
            </button>
          </div>
        </header>

        {/* Backend URL Panel */}
        {showApiBox && (
          <form className="card api-card" onSubmit={saveApiUrl}>
            <label className="label">Render FastAPI Backend URL (bina end slash ke)</label>
            <div className="api-row">
              <input
                className="input"
                type="url"
                placeholder="https://cricket-backend-xxxx.onrender.com"
                value={apiDraft}
                onChange={(e) => setApiDraft(e.target.value)}
              />
              <button type="submit" className="btn-primary-sm">Save &amp; Connect</button>
            </div>
            <p className="tiny-hint">
              Permanent default ke liye Vercel Environment Variable <code>VITE_API_URL</code> set karein.
            </p>
          </form>
        )}

        {/* Cold-start Banner */}
        {anyLoading && elapsedSec >= 3 && (
          <div className="banner banner-info">
            <span className="spinner" />
            <div>
              <b>Render free-tier server wake up ho raha hai ({elapsedSec}s)...</b>
              <div className="tiny-hint">Inactivity ke baad pehli request 30-60 seconds le sakti hai.</div>
            </div>
          </div>
        )}

        {metaError && (
          <div className="banner banner-err">
            <span>/meta load failed: {metaError}</span>
            <button type="button" className="btn-ghost-sm" onClick={() => loadMeta(apiUrl)}>
              Retry
            </button>
          </div>
        )}

        {/* League + Men/Women Controls */}
        <section className="card top-controls">
          <div className="grid-2-tight">
            <div className="field">
              <label className="label">League / Format</label>
              <select
                className="input"
                value={league}
                onChange={(e) => handleLeagueChange(e.target.value)}
              >
                {leagues.map((lg) => (
                  <option key={lg} value={lg}>{lg}</option>
                ))}
              </select>
            </div>

            <div className="field">
              <label className="label">
                Category{" "}
                {genderLockedWomen ? "(Women's Only)" : genderLockedMen ? "(Men's Only)" : ""}
              </label>
              <div className="seg-group">
                <button
                  type="button"
                  disabled={genderLockedWomen}
                  className={`seg-btn ${isWomen === 0 ? "active" : ""}`}
                  onClick={() => handleGenderChange(0)}
                >
                  Men
                </button>
                <button
                  type="button"
                  disabled={genderLockedMen}
                  className={`seg-btn ${isWomen === 1 ? "active" : ""}`}
                  onClick={() => handleGenderChange(1)}
                >
                  Women
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Tabs */}
        <nav className="tabs">
          <button
            type="button"
            className={`tab-btn ${tab === "prematch" ? "active" : ""}`}
            onClick={() => { setTab("prematch"); setPredError(""); }}
          >
            Pre-Match (Toss)
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === "first" ? "active" : ""}`}
            onClick={() => { setTab("first"); setPredError(""); }}
          >
            1st Innings Score
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === "chase" ? "active" : ""}`}
            onClick={() => { setTab("chase"); setPredError(""); }}
          >
            2nd Innings Chase
          </button>
        </nav>

        {/* Active Form */}
        <form className="card" onSubmit={handlePredict}>
          {tab === "prematch" && (
            <>
              <div className="grid-2">
                <SearchableSelect
                  label="Team 1"
                  value={pm.team1}
                  options={teamOptions}
                  placeholder="Search team..."
                  onChange={(v) => setPm((p) => ({ ...p, team1: v }))}
                />
                <SearchableSelect
                  label="Team 2"
                  value={pm.team2}
                  options={teamOptions}
                  placeholder="Search team..."
                  onChange={(v) => setPm((p) => ({ ...p, team2: v }))}
                />
              </div>

              <div className="grid-2">
                <SearchableSelect
                  label="City / Venue"
                  value={pm.city}
                  options={cityOptions}
                  placeholder="Search city..."
                  onChange={(v) => setPm((p) => ({ ...p, city: v }))}
                />
                <div className="field">
                  <label className="label">Toss Winner</label>
                  <div className="seg-group">
                    <button
                      type="button"
                      className={`seg-btn ${pm.tossSide === "team1" ? "active" : ""}`}
                      onClick={() => setPm((p) => ({ ...p, tossSide: "team1" }))}
                    >
                      {pm.team1 || "Team 1"}
                    </button>
                    <button
                      type="button"
                      className={`seg-btn ${pm.tossSide === "team2" ? "active" : ""}`}
                      onClick={() => setPm((p) => ({ ...p, tossSide: "team2" }))}
                    >
                      {pm.team2 || "Team 2"}
                    </button>
                  </div>
                </div>
              </div>

              <div className="field">
                <label className="label">Toss Decision</label>
                <div className="seg-group" style={{ maxWidth: 280 }}>
                  <button
                    type="button"
                    className={`seg-btn ${pm.tossDecision === "field" ? "active" : ""}`}
                    onClick={() => setPm((p) => ({ ...p, tossDecision: "field" }))}
                  >
                    Bowl / Field First
                  </button>
                  <button
                    type="button"
                    className={`seg-btn ${pm.tossDecision === "bat" ? "active" : ""}`}
                    onClick={() => setPm((p) => ({ ...p, tossDecision: "bat" }))}
                  >
                    Bat First
                  </button>
                </div>
              </div>
            </>
          )}

          {tab === "first" && (
            <>
              <div className="grid-2">
                <SearchableSelect
                  label="Batting Team"
                  value={f1.battingTeam}
                  options={teamOptions}
                  placeholder="Search team..."
                  onChange={(v) => setF1((p) => ({ ...p, battingTeam: v }))}
                />
                <SearchableSelect
                  label="Bowling Team"
                  value={f1.bowlingTeam}
                  options={teamOptions}
                  placeholder="Search team..."
                  onChange={(v) => setF1((p) => ({ ...p, bowlingTeam: v }))}
                />
              </div>

              <div className="grid-4">
                <SearchableSelect
                  label="City / Venue"
                  value={f1.city}
                  options={cityOptions}
                  placeholder="City..."
                  onChange={(v) => setF1((p) => ({ ...p, city: v }))}
                />
                <div className="field">
                  <label className="label">Current Score</label>
                  <input
                    className="input"
                    type="text"
                    inputMode="numeric"
                    value={f1.currentScore}
                    onChange={(e) => setF1((p) => ({ ...p, currentScore: e.target.value }))}
                    onBlur={() => setF1((p) => ({ ...p, currentScore: cleanIntInput(p.currentScore) || "0" }))}
                  />
                </div>
                <div className="field">
                  <label className="label">Overs (e.g. 6.2)</label>
                  <input
                    className="input"
                    type="text"
                    inputMode="decimal"
                    value={f1.overs}
                    onChange={(e) => setF1((p) => ({ ...p, overs: e.target.value }))}
                    onBlur={() => setF1((p) => ({ ...p, overs: parseOversInput(p.overs).str }))}
                  />
                </div>
                <div className="field">
                  <label className="label">Wickets Out</label>
                  <input
                    className="input"
                    type="number"
                    min="0"
                    max="10"
                    value={f1.wicketsOut}
                    onChange={(e) => setF1((p) => ({ ...p, wicketsOut: e.target.value }))}
                  />
                </div>
              </div>

              <div className="quick-bar">
                <span className="quick-lbl">Quick Ball:</span>
                {[0, 1, 2, 4, 6].map((r) => (
                  <button key={r} type="button" className="q-btn" onClick={() => applyQuickBall("first", r, false)}>
                    +{r}
                  </button>
                ))}
                <button type="button" className="q-btn q-wkt" onClick={() => applyQuickBall("first", 0, true)}>
                  W
                </button>
              </div>

              <div className="momentum-box">
                <div className="mom-title">Momentum Inputs (Optional — khaali chhodein toh CRR estimate hoga)</div>
                <div className="grid-3">
                  <div className="field">
                    <label className="label">Runs Last 12 Balls</label>
                    <input
                      className="input"
                      type="number"
                      min="0"
                      placeholder="Auto"
                      value={f1.runsLast12}
                      onChange={(e) => setF1((p) => ({ ...p, runsLast12: e.target.value }))}
                    />
                  </div>
                  <div className="field">
                    <label className="label">Runs Last 18 Balls</label>
                    <input
                      className="input"
                      type="number"
                      min="0"
                      placeholder="Auto"
                      value={f1.runsLast18}
                      onChange={(e) => setF1((p) => ({ ...p, runsLast18: e.target.value }))}
                    />
                  </div>
                  <div className="field">
                    <label className="label">Wkts Last 12 Balls</label>
                    <input
                      className="input"
                      type="number"
                      min="0"
                      max="10"
                      placeholder="Auto"
                      value={f1.wktsLast12}
                      onChange={(e) => setF1((p) => ({ ...p, wktsLast12: e.target.value }))}
                    />
                  </div>
                </div>
              </div>
            </>
          )}

          {tab === "chase" && (
            <>
              <div className="grid-2">
                <SearchableSelect
                  label="Chasing Team (Batting)"
                  value={ch.battingTeam}
                  options={teamOptions}
                  placeholder="Search team..."
                  onChange={(v) => setCh((p) => ({ ...p, battingTeam: v }))}
                />
                <SearchableSelect
                  label="Defending Team (Bowling)"
                  value={ch.bowlingTeam}
                  options={teamOptions}
                  placeholder="Search team..."
                  onChange={(v) => setCh((p) => ({ ...p, bowlingTeam: v }))}
                />
              </div>

              <div className="grid-5">
                <SearchableSelect
                  label="City / Venue"
                  value={ch.city}
                  options={cityOptions}
                  placeholder="City..."
                  onChange={(v) => setCh((p) => ({ ...p, city: v }))}
                />
                <div className="field">
                  <label className="label">Target Runs</label>
                  <input
                    className="input"
                    type="text"
                    inputMode="numeric"
                    value={ch.targetRuns}
                    onChange={(e) => setCh((p) => ({ ...p, targetRuns: e.target.value }))}
                    onBlur={() => setCh((p) => ({ ...p, targetRuns: cleanIntInput(p.targetRuns) || "1" }))}
                  />
                </div>
                <div className="field">
                  <label className="label">Current Score</label>
                  <input
                    className="input"
                    type="text"
                    inputMode="numeric"
                    value={ch.currentScore}
                    onChange={(e) => setCh((p) => ({ ...p, currentScore: e.target.value }))}
                    onBlur={() => setCh((p) => ({ ...p, currentScore: cleanIntInput(p.currentScore) || "0" }))}
                  />
                </div>
                <div className="field">
                  <label className="label">Overs (e.g. 11.0)</label>
                  <input
                    className="input"
                    type="text"
                    inputMode="decimal"
                    value={ch.overs}
                    onChange={(e) => setCh((p) => ({ ...p, overs: e.target.value }))}
                    onBlur={() => setCh((p) => ({ ...p, overs: parseOversInput(p.overs).str }))}
                  />
                </div>
                <div className="field">
                  <label className="label">Wickets Out</label>
                  <input
                    className="input"
                    type="number"
                    min="0"
                    max="10"
                    value={ch.wicketsOut}
                    onChange={(e) => setCh((p) => ({ ...p, wicketsOut: e.target.value }))}
                  />
                </div>
              </div>

              <div className="quick-bar">
                <span className="quick-lbl">Quick Ball:</span>
                {[0, 1, 2, 4, 6].map((r) => (
                  <button key={r} type="button" className="q-btn" onClick={() => applyQuickBall("chase", r, false)}>
                    +{r}
                  </button>
                ))}
                <button type="button" className="q-btn q-wkt" onClick={() => applyQuickBall("chase", 0, true)}>
                  W
                </button>
              </div>

              <div className="momentum-box">
                <div className="mom-title">Momentum Inputs (Collapse/Surge pakadne ke liye best)</div>
                <div className="grid-3">
                  <div className="field">
                    <label className="label">Runs Last 12 Balls</label>
                    <input
                      className="input"
                      type="number"
                      min="0"
                      placeholder="Auto"
                      value={ch.runsLast12}
                      onChange={(e) => setCh((p) => ({ ...p, runsLast12: e.target.value }))}
                    />
                  </div>
                  <div className="field">
                    <label className="label">Runs Last 18 Balls</label>
                    <input
                      className="input"
                      type="number"
                      min="0"
                      placeholder="Auto"
                      value={ch.runsLast18}
                      onChange={(e) => setCh((p) => ({ ...p, runsLast18: e.target.value }))}
                    />
                  </div>
                  <div className="field">
                    <label className="label">Wkts Last 12 Balls</label>
                    <input
                      className="input"
                      type="number"
                      min="0"
                      max="10"
                      placeholder="Auto"
                      value={ch.wktsLast12}
                      onChange={(e) => setCh((p) => ({ ...p, wktsLast12: e.target.value }))}
                    />
                  </div>
                </div>
              </div>
            </>
          )}

          {predError && <div className="banner banner-err" style={{ marginTop: 12 }}>{predError}</div>}

          <button type="submit" className="btn-submit" disabled={predLoading}>
            {predLoading
              ? `Calculating${elapsedSec >= 2 ? ` (${elapsedSec}s)` : "..."}`
              : tab === "prematch"
              ? "Predict Pre-Match Probability"
              : tab === "first"
              ? "Predict 1st Innings Score"
              : "Predict Win Probability"}
          </button>
        </form>

        {/* Results Section */}
        {tab === "prematch" && pmRes && (
          <section className={`card result-card ${isPmStale ? "stale" : ""}`}>
            {isPmStale && (
              <div className="stale-banner">
                Inputs changed — updated result ke liye Predict dubara dabayein!
              </div>
            )}
            <div className="res-header">
              <span>Pre-Match Projection &middot; {pmRes.data.city}</span>
              <span
                className="status-badge"
                style={{
                  background: getBadgeStyle(pmRes.data.badge).bg,
                  borderColor: getBadgeStyle(pmRes.data.badge).border,
                  color: getBadgeStyle(pmRes.data.badge).color,
                }}
              >
                {pmRes.data.badge}
              </span>
            </div>

            <div className="prob-row">
              <div className="prob-team">
                <div className="p-name">{pmRes.data.team1}</div>
                <div className="p-val txt-pos">{pmRes.data.team1_win_pct.toFixed(1)}%</div>
                <div className="p-sub">Elo {pmRes.data.elo_team1}</div>
              </div>
              <div className="prob-team right">
                <div className="p-name">{pmRes.data.team2}</div>
                <div className="p-val txt-sky">{pmRes.data.team2_win_pct.toFixed(1)}%</div>
                <div className="p-sub">Elo {pmRes.data.elo_team2}</div>
              </div>
            </div>

            <div className="prob-bar">
              <div className="bar-a" style={{ width: `${pmRes.data.team1_win_pct}%` }} />
              <div className="bar-b" style={{ width: `${pmRes.data.team2_win_pct}%` }} />
            </div>

            <div className="stat-chips">
              <span className="chip">Venue Par: <b>{pmRes.data.venue_avg_score}</b></span>
              <span className="chip">Venue Chase Win: <b>{pmRes.data.venue_chase_pct}%</b></span>
            </div>

            {pmRes.data.warnings?.length > 0 && (
              <ul className="warn-list">
                {pmRes.data.warnings.map((w, i) => <li key={i}>{w}</li>)}
              </ul>
            )}

            <OddsEdgeCalculator
              sideA={pmRes.data.team1}
              sideB={pmRes.data.team2}
              probAPct={pmRes.data.team1_win_pct}
              probBPct={pmRes.data.team2_win_pct}
              oddsA={pmOdds.a}
              oddsB={pmOdds.b}
              onOddsAChange={(v) => setPmOdds((p) => ({ ...p, a: v }))}
              onOddsBChange={(v) => setPmOdds((p) => ({ ...p, b: v }))}
            />
          </section>
        )}

        {tab === "first" && f1Res && (
          <section className={`card result-card ${isF1Stale ? "stale" : ""}`}>
            {isF1Stale && (
              <div className="stale-banner">
                Inputs changed — updated score ke liye Predict dubara dabayein!
              </div>
            )}
            <div className="res-header">
              <span>{f1Res.data.batting_team} Projected Score ({f1Res.data.normalized_overs} ov)</span>
              <span className="chip">Dynamic Range &plusmn;{f1Res.data.error_margin}</span>
            </div>

            <div className="score-hero">
              <div className="score-big">{f1Res.data.projected_score}</div>
              <div className="score-range">
                Realistic Range: <b>{f1Res.data.range_low} - {f1Res.data.range_high}</b>
              </div>
            </div>

            <div className="stat-chips">
              <span className="chip">CRR: <b>{f1Res.data.crr}</b></span>
              <span className="chip">Venue Par: <b>{f1Res.data.venue_avg_score}</b></span>
              <span className="chip">vs Par: <b>{f1Res.data.projected_score >= f1Res.data.venue_avg_score ? "+" : ""}{(f1Res.data.projected_score - f1Res.data.venue_avg_score).toFixed(0)}</b></span>
            </div>

            {f1Res.data.warnings?.length > 0 && (
              <ul className="warn-list">
                {f1Res.data.warnings.map((w, i) => <li key={i}>{w}</li>)}
              </ul>
            )}
          </section>
        )}

        {tab === "chase" && chRes && (
          <section className={`card result-card ${isChStale ? "stale" : ""}`}>
            {isChStale && (
              <div className="stale-banner">
                Inputs changed — updated win % ke liye Predict dubara dabayein!
              </div>
            )}
            <div className="res-header">
              <span>Live Chase ({chRes.data.normalized_overs} ov) &middot; {chRes.data.city}</span>
              <span
                className="status-badge"
                style={{
                  background: getBadgeStyle(chRes.data.badge).bg,
                  borderColor: getBadgeStyle(chRes.data.badge).border,
                  color: getBadgeStyle(chRes.data.badge).color,
                }}
              >
                {chRes.data.badge}
              </span>
            </div>

            <div className="prob-row">
              <div className="prob-team">
                <div className="p-name">{chRes.data.batting_team}</div>
                <div className="p-val txt-pos">{chRes.data.batting_win_pct.toFixed(1)}%</div>
                {chRes.data.elo_bat !== undefined && <div className="p-sub">Elo {chRes.data.elo_bat}</div>}
              </div>
              <div className="prob-team right">
                <div className="p-name">{chRes.data.bowling_team}</div>
                <div className="p-val txt-sky">{chRes.data.bowling_win_pct.toFixed(1)}%</div>
                {chRes.data.elo_bowl !== undefined && <div className="p-sub">Elo {chRes.data.elo_bowl}</div>}
              </div>
            </div>

            <div className="prob-bar">
              <div className="bar-a" style={{ width: `${chRes.data.batting_win_pct}%` }} />
              <div className="bar-b" style={{ width: `${chRes.data.bowling_win_pct}%` }} />
            </div>

            <div className="stat-chips">
              <span className="chip">Need <b>{chRes.data.runs_left}</b> in <b>{chRes.data.balls_left}</b> balls</span>
              <span className="chip">CRR: <b>{chRes.data.crr}</b></span>
              <span className="chip">RRR: <b>{chRes.data.rrr}</b></span>
              {chRes.data.venue_avg_score !== undefined && (
                <span className="chip">Venue Par: <b>{chRes.data.venue_avg_score}</b></span>
              )}
            </div>

            {chRes.data.warnings?.length > 0 && (
              <ul className="warn-list">
                {chRes.data.warnings.map((w, i) => <li key={i}>{w}</li>)}
              </ul>
            )}

            <OddsEdgeCalculator
              sideA={chRes.data.batting_team}
              sideB={chRes.data.bowling_team}
              probAPct={chRes.data.batting_win_pct}
              probBPct={chRes.data.bowling_win_pct}
              oddsA={chOdds.a}
              oddsB={chOdds.b}
              onOddsAChange={(v) => setChOdds((p) => ({ ...p, a: v }))}
              onOddsBChange={(v) => setChOdds((p) => ({ ...p, b: v }))}
            />
          </section>
        )}

        {/* Live Dew & Wind Card */}
        <section className="card dew-card">
          <div className="dew-head">
            <div>
              <div className="dew-title">Live Stadium Dew &amp; Wind Index</div>
              <div className="tiny-hint">Open-Meteo live check for <b>{activeCity || "select a city"}</b> (context only — ML weight se alag)</div>
            </div>
            <button
              type="button"
              className="btn-secondary"
              disabled={weatherLoading || !activeCity.trim()}
              onClick={handleWeatherCheck}
            >
              {weatherLoading ? "Checking..." : "Check Live Dew"}
            </button>
          </div>

          {weatherError && <div className="banner banner-err" style={{ marginTop: 10 }}>{weatherError}</div>}

          {weatherRes && (
            <div className="dew-body">
              <div className="dew-top">
                <span className="dew-city">{weatherRes.city}</span>
                <span
                  className="status-badge"
                  style={{
                    background: getDewStyle(weatherRes.dew_risk).bg,
                    borderColor: getDewStyle(weatherRes.dew_risk).border,
                    color: getDewStyle(weatherRes.dew_risk).color,
                  }}
                >
                  {weatherRes.dew_risk}
                </span>
              </div>
              <div className="dew-grid">
                <div className="dew-stat"><span>Temp</span><b>{weatherRes.temp_c}&deg;C</b></div>
                <div className="dew-stat"><span>Dew Pt</span><b>{weatherRes.dew_point_c}&deg;C</b></div>
                <div className="dew-stat"><span>Temp-Dew Gap</span><b>{weatherRes.temp_dew_gap_c}&deg;C</b></div>
                <div className="dew-stat"><span>Humidity</span><b>{weatherRes.humidity_pct}%</b></div>
                <div className="dew-stat"><span>Cloud</span><b>{weatherRes.cloud_cover_pct}%</b></div>
                <div className="dew-stat"><span>Wind / Gusts</span><b>{weatherRes.wind_kmh} / {weatherRes.gusts_kmh} km/h</b></div>
              </div>
              <p className="dew-note">{weatherRes.note}</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

const APP_STYLES = `
  * { box-sizing: border-box; }
  body { margin: 0; background: #0b1120; color: #f1f5f9; font-family: Inter, system-ui, -apple-system, sans-serif; }
  .app-shell { min-height: 100vh; padding: 18px 14px 48px; background: radial-gradient(circle at top, #13203d 0%, #0b1120 58%); }
  .container { max-width: 820px; margin: 0 auto; display: flex; flex-direction: column; gap: 14px; }

  .header { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap; }
  .header h1 { margin: 0; font-size: 1.5rem; font-weight: 800; letter-spacing: -0.02em; display: flex; align-items: center; gap: 8px; }
  .ver-pill { font-size: 0.7rem; background: rgba(16,185,129,0.18); color: #6ee7b7; border: 1px solid rgba(16,185,129,0.45); padding: 2px 8px; border-radius: 999px; font-weight: 700; }
  .subtitle { margin: 4px 0 0; font-size: 0.85rem; color: #94a3b8; }
  .header-right { display: flex; align-items: center; gap: 8px; }

  .conn-dot { font-size: 0.76rem; padding: 4px 10px; border-radius: 999px; font-weight: 600; border: 1px solid #334155; }
  .conn-dot.ok { background: rgba(16,185,129,0.14); color: #6ee7b7; border-color: #059669; }
  .conn-dot.err { background: rgba(239,68,68,0.14); color: #fca5a5; border-color: #dc2626; }
  .conn-dot.wait { background: rgba(245,158,11,0.14); color: #fcd34d; border-color: #d97706; }

  .card { background: rgba(17,24,39,0.92); border: 1px solid #1f2937; border-radius: 14px; padding: 16px; box-shadow: 0 8px 28px rgba(0,0,0,0.3); }
  .api-card code { background: #1e293b; padding: 1px 5px; border-radius: 4px; color: #7dd3fc; }
  .api-row { display: flex; gap: 8px; margin-top: 6px; }
  .top-controls { padding: 12px 16px; }

  .tabs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .tab-btn { background: #111827; color: #94a3b8; border: 1px solid #1f2937; padding: 10px 8px; border-radius: 10px; font-size: 0.88rem; font-weight: 600; cursor: pointer; transition: 0.15s; }
  .tab-btn:hover { color: #f1f5f9; border-color: #334155; }
  .tab-btn.active { background: #1e293b; color: #10b981; border-color: #10b981; }

  .grid-2 { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; margin-bottom: 12px; }
  .grid-2-tight { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
  .grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
  .grid-4 { display: grid; grid-template-columns: 1.4fr 1fr 0.9fr 0.9fr; gap: 10px; margin-bottom: 10px; }
  .grid-5 { display: grid; grid-template-columns: 1.4fr 0.9fr 0.9fr 0.85fr 0.8fr; gap: 10px; margin-bottom: 10px; }

  .field { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
  .label { font-size: 0.76rem; color: #94a3b8; font-weight: 600; }
  .input { width: 100%; background: #0f172a; color: #f8fafc; border: 1px solid #334155; border-radius: 9px; padding: 9px 11px; font-size: 0.9rem; outline: none; transition: 0.15s; }
  .input:focus { border-color: #10b981; box-shadow: 0 0 0 2px rgba(16,185,129,0.2); }

  .combo-wrap { position: relative; }
  .combo-input { padding-right: 28px; }
  .combo-clear { position: absolute; right: 7px; top: 50%; transform: translateY(-50%); background: transparent; border: none; color: #64748b; font-size: 0.9rem; cursor: pointer; padding: 2px 5px; }
  .combo-clear:hover { color: #f8fafc; }
  .combo-menu { position: absolute; z-index: 40; left: 0; right: 0; top: calc(100% + 4px); background: #0f172a; border: 1px solid #334155; border-radius: 10px; max-height: 220px; overflow-y: auto; box-shadow: 0 12px 28px rgba(0,0,0,0.45); }
  .combo-item { padding: 8px 11px; font-size: 0.88rem; cursor: pointer; color: #e2e8f0; border-bottom: 1px solid rgba(30,41,59,0.7); }
  .combo-item:last-child { border-bottom: none; }
  .combo-item:hover, .combo-item.active { background: #1e293b; color: #6ee7b7; }
  .combo-custom { color: #7dd3fc; font-style: italic; }
  .combo-empty { padding: 10px; font-size: 0.82rem; color: #64748b; text-align: center; }

  .seg-group { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
  .seg-btn { background: #0f172a; color: #cbd5e1; border: 1px solid #334155; border-radius: 9px; padding: 8px 6px; font-size: 0.82rem; font-weight: 600; cursor: pointer; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .seg-btn.active { background: rgba(16,185,129,0.18); color: #6ee7b7; border-color: #10b981; }
  .seg-btn:disabled { opacity: 0.35; cursor: not-allowed; }

  .quick-bar { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin-bottom: 12px; }
  .quick-lbl { font-size: 0.76rem; color: #94a3b8; margin-right: 4px; }
  .q-btn { background: #1e293b; color: #e2e8f0; border: 1px solid #334155; border-radius: 7px; padding: 5px 10px; font-size: 0.8rem; font-weight: 700; cursor: pointer; }
  .q-btn:hover { border-color: #10b981; color: #6ee7b7; }
  .q-wkt { background: rgba(239,68,68,0.15); border-color: rgba(239,68,68,0.45); color: #fca5a5; }
  .q-wkt:hover { background: rgba(239,68,68,0.28); color: #fecaca; border-color: #ef4444; }

  .momentum-box { background: rgba(15,23,42,0.7); border: 1px dashed #334155; border-radius: 10px; padding: 10px 12px; margin-bottom: 12px; }
  .mom-title { font-size: 0.76rem; color: #94a3b8; font-weight: 600; margin-bottom: 8px; }

  .btn-submit { width: 100%; background: linear-gradient(90deg, #10b981, #059669); color: #052e16; font-weight: 800; font-size: 0.95rem; border: none; border-radius: 10px; padding: 11px; cursor: pointer; margin-top: 6px; transition: 0.15s; }
  .btn-submit:hover { filter: brightness(1.08); }
  .btn-submit:disabled { opacity: 0.6; cursor: not-allowed; }
  .btn-primary-sm { background: #10b981; color: #052e16; border: none; border-radius: 9px; padding: 0 14px; font-weight: 700; cursor: pointer; white-space: nowrap; }
  .btn-secondary { background: #1e293b; color: #7dd3fc; border: 1px solid #38bdf8; border-radius: 9px; padding: 8px 14px; font-weight: 600; font-size: 0.84rem; cursor: pointer; white-space: nowrap; }
  .btn-secondary:disabled { opacity: 0.45; cursor: not-allowed; }
  .btn-ghost { background: transparent; color: #cbd5e1; border: 1px solid #334155; border-radius: 8px; padding: 4px 10px; font-size: 0.78rem; cursor: pointer; }
  .btn-ghost-sm { background: transparent; color: #fca5a5; border: 1px solid #ef4444; border-radius: 6px; padding: 2px 8px; font-size: 0.76rem; cursor: pointer; }

  .banner { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 12px; border-radius: 10px; font-size: 0.84rem; }
  .banner-info { background: rgba(56,189,248,0.12); border: 1px solid rgba(56,189,248,0.4); color: #bae6fd; justify-content: flex-start; }
  .banner-err { background: rgba(239,68,68,0.14); border: 1px solid rgba(239,68,68,0.45); color: #fecaca; }
  .spinner { width: 16px; height: 16px; border: 2px solid rgba(186,230,253,0.3); border-top-color: #38bdf8; border-radius: 50%; animation: spin 0.8s linear infinite; flex-shrink: 0; }
  @keyframes spin { to { transform: rotate(360deg); } }

  .result-card { border-color: #334155; transition: opacity 0.2s; }
  .result-card.stale { opacity: 0.65; border-color: #f59e0b; }
  .stale-banner { background: rgba(245,158,11,0.16); color: #fcd34d; border: 1px solid rgba(245,158,11,0.5); padding: 7px 10px; border-radius: 8px; font-size: 0.8rem; font-weight: 700; margin-bottom: 10px; text-align: center; }
  .res-header { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 0.85rem; font-weight: 700; color: #cbd5e1; margin-bottom: 12px; }
  .status-badge { font-size: 0.72rem; font-weight: 800; padding: 3px 10px; border-radius: 999px; border: 1px solid; letter-spacing: 0.03em; }

  .prob-row { display: flex; justify-content: space-between; align-items: flex-end; gap: 12px; margin-bottom: 10px; }
  .prob-team { min-width: 0; }
  .prob-team.right { text-align: right; }
  .p-name { font-size: 0.92rem; color: #e2e8f0; font-weight: 600; }
  .p-val { font-size: 2rem; font-weight: 800; line-height: 1.1; }
  .p-sub { font-size: 0.75rem; color: #94a3b8; }
  .txt-pos { color: #34d399; }
  .txt-sky { color: #38bdf8; }
  .txt-neg { color: #f87171; }

  .prob-bar { display: flex; height: 12px; border-radius: 999px; overflow: hidden; background: #1e293b; margin-bottom: 12px; }
  .bar-a { background: linear-gradient(90deg, #10b981, #34d399); transition: width 0.35s ease; }
  .bar-b { background: linear-gradient(90deg, #0284c7, #38bdf8); transition: width 0.35s ease; }

  .score-hero { text-align: center; padding: 10px 0 14px; }
  .score-big { font-size: 3rem; font-weight: 900; color: #34d399; line-height: 1; }
  .score-range { font-size: 0.92rem; color: #cbd5e1; margin-top: 6px; }

  .stat-chips { display: flex; flex-wrap: wrap; gap: 8px; }
  .chip { background: #1e293b; color: #cbd5e1; font-size: 0.78rem; padding: 4px 10px; border-radius: 999px; border: 1px solid #334155; }
  .warn-list { margin: 12px 0 0; padding: 8px 12px 8px 26px; background: rgba(245,158,11,0.1); border: 1px solid rgba(245,158,11,0.35); border-radius: 9px; color: #fde68a; font-size: 0.8rem; }
  .warn-list li { margin: 3px 0; }

  .odds-box { margin-top: 14px; padding-top: 14px; border-top: 1px solid #1f2937; }
  .odds-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 6px; font-size: 0.82rem; font-weight: 700; color: #cbd5e1; margin-bottom: 10px; }
  .odds-vig { font-size: 0.74rem; color: #94a3b8; font-weight: 600; }
  .odds-card { background: #0f172a; border: 1px solid #1f2937; border-radius: 10px; padding: 10px; }
  .odds-team { font-size: 0.82rem; font-weight: 700; margin-bottom: 6px; color: #e2e8f0; }
  .odds-input-row { display: flex; align-items: center; gap: 8px; }
  .odds-model { font-size: 0.75rem; color: #94a3b8; white-space: nowrap; }
  .odds-metrics { margin-top: 8px; display: flex; flex-wrap: wrap; gap: 8px 12px; align-items: center; font-size: 0.78rem; color: #cbd5e1; }
  .ev-pill { font-size: 0.7rem; font-weight: 800; padding: 2px 8px; border-radius: 999px; }
  .ev-pos { background: rgba(16,185,129,0.2); color: #6ee7b7; border: 1px solid #10b981; }
  .ev-mid { background: rgba(245,158,11,0.2); color: #fcd34d; border: 1px solid #f59e0b; }
  .ev-neg { background: rgba(239,68,68,0.16); color: #fca5a5; border: 1px solid #ef4444; }
  .odds-note { margin-top: 8px; font-size: 0.74rem; color: #64748b; }

  .dew-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; }
  .dew-title { font-size: 0.92rem; font-weight: 700; color: #e2e8f0; }
  .dew-body { margin-top: 12px; padding-top: 12px; border-top: 1px solid #1f2937; }
  .dew-top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
  .dew-city { font-weight: 700; font-size: 0.95rem; }
  .dew-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .dew-stat { background: #0f172a; border: 1px solid #1f2937; border-radius: 8px; padding: 8px 10px; display: flex; flex-direction: column; gap: 2px; }
  .dew-stat span { font-size: 0.72rem; color: #94a3b8; }
  .dew-stat b { font-size: 0.92rem; color: #f8fafc; }
  .dew-note { margin: 10px 0 0; font-size: 0.82rem; color: #cbd5e1; }
  .tiny-hint { font-size: 0.74rem; color: #64748b; margin-top: 4px; }

  @media (max-width: 680px) {
    .grid-2, .grid-2-tight, .grid-3, .grid-4, .grid-5 { grid-template-columns: 1fr; }
    .dew-grid { grid-template-columns: repeat(2, 1fr); }
    .p-val { font-size: 1.65rem; }
    .tabs { grid-template-columns: 1fr; }
    .api-row { flex-direction: column; }
    .btn-primary-sm { padding: 9px; }
  }
`;
