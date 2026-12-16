import { useState } from "react";

const API_BASE = "https://cricket-backend-ydfn.onrender.com";

const TEAM_ALIASES = {
  IND: "India", AUS: "Australia", ENG: "England", SA: "South Africa",
  NZ: "New Zealand", PAK: "Pakistan", SL: "Sri Lanka", WI: "West Indies",
  BAN: "Bangladesh", AFG: "Afghanistan",
  MI: "Mumbai Indians", CSK: "Chennai Super Kings",
  RCB: "Royal Challengers Bengaluru", KKR: "Kolkata Knight Riders",
  SRH: "Sunrisers Hyderabad", RR: "Rajasthan Royals",
  DC: "Delhi Capitals", PBKS: "Punjab Kings",
  GT: "Gujarat Titans", LSG: "Lucknow Super Giants",
  ADKR: "Abu Dhabi Knight Riders", GG: "Gulf Giants",
  MIE: "MI Emirates", DV: "Desert Vipers", SW: "Sharjah Warriorz",
  DCAP: "Dubai Capitals",
};

const TEAMS = [
  "India", "Australia", "England", "South Africa", "New Zealand",
  "Pakistan", "Sri Lanka", "West Indies", "Bangladesh", "Afghanistan",
  "Mumbai Indians", "Chennai Super Kings", "Royal Challengers Bengaluru",
  "Kolkata Knight Riders", "Sunrisers Hyderabad", "Rajasthan Royals",
  "Delhi Capitals", "Punjab Kings", "Gujarat Titans", "Lucknow Super Giants",
  "Abu Dhabi Knight Riders", "Gulf Giants", "MI Emirates",
  "Desert Vipers", "Sharjah Warriorz", "Dubai Capitals",
  "Sydney Sixers", "Perth Scorchers", "Melbourne Stars", "Brisbane Heat",
  "Sunrisers Eastern Cape", "MI Cape Town", "Paarl Royals", "Joburg Super Kings"
];

const CITIES = [
  "Mumbai", "Bengaluru", "Delhi", "Chennai", "Kolkata", "Hyderabad",
  "Ahmedabad", "Dubai", "Abu Dhabi", "Sharjah", "Melbourne", "Sydney",
  "Perth", "London", "Johannesburg", "Cape Town", "Colombo", "Lahore",
  "Dhaka", "Barbados", "New York"
];

function normalizeTeam(name) {
  const cleaned = name.trim();
  const upper = cleaned.toUpperCase();
  return TEAM_ALIASES[upper] || cleaned;
}

export default function App() {
  const [activeTab, setActiveTab] = useState("chase"); // "prematch" | "first" | "chase"
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Tab 1: Pre-Match State
  const [pmForm, setPmForm] = useState({
    team1: "India",
    team2: "Australia",
    city: "Mumbai",
    toss_winner: "India",
    toss_decision: "field",
  });
  const [pmResult, setPmResult] = useState(null);

  // Tab 2: 1st Innings State
  const [f1Form, setF1Form] = useState({
    batting_team: "India",
    bowling_team: "Australia",
    city: "Mumbai",
    current_score: 98,
    overs_completed: 11.4,
    wickets_fallen: 2,
  });
  const [f1Result, setF1Result] = useState(null);

  // Tab 3: 2nd Innings Chase State
  const [chaseForm, setChaseForm] = useState({
    batting_team: "Gulf Giants",
    bowling_team: "Abu Dhabi Knight Riders",
    city: "Abu Dhabi",
    target_runs: 201,
    current_score: 112,
    overs_completed: 12.2,
    wickets_fallen: 3,
  });
  const [chaseResult, setChaseResult] = useState(null);

  const callApi = async (endpoint, payload, onSuccess) => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`${API_BASE}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Server error");
      const data = await res.json();
      onSuccess(data);
    } catch (err) {
      setError("Server abhi wake up ho raha hai, 30 second baad dubara click karein.");
    } finally {
      setLoading(false);
    }
  };

  // Handlers
  const handlePmSubmit = (e) => {
    e.preventDefault();
    const t1 = normalizeTeam(pmForm.team1);
    const t2 = normalizeTeam(pmForm.team2);
    const tw = normalizeTeam(pmForm.toss_winner);
    setPmForm({ ...pmForm, team1: t1, team2: t2, toss_winner: tw });
    callApi("/predict-prematch", { ...pmForm, team1: t1, team2: t2, toss_winner: tw }, setPmResult);
  };

  const handleF1Submit = (e) => {
    e.preventDefault();
    const bat = normalizeTeam(f1Form.batting_team);
    const bowl = normalizeTeam(f1Form.bowling_team);
    setF1Form({ ...f1Form, batting_team: bat, bowling_team: bowl });
    callApi("/predict-first-innings", { ...f1Form, batting_team: bat, bowling_team: bowl }, setF1Result);
  };

  const handleChaseSubmit = (e) => {
    e.preventDefault();
    const bat = normalizeTeam(chaseForm.batting_team);
    const bowl = normalizeTeam(chaseForm.bowling_team);
    setChaseForm({ ...chaseForm, batting_team: bat, bowling_team: bowl });
    callApi("/predict", { ...chaseForm, batting_team: bat, bowling_team: bowl }, setChaseResult);
  };

  // Chase Live Calculations
  const runsLeft = Math.max(0, chaseForm.target_runs - chaseForm.current_score);
  const fullOvers = Math.floor(chaseForm.overs_completed);
  const balls = Math.round((chaseForm.overs_completed - fullOvers) * 10);
  const ballsBowled = Math.max(1, fullOvers * 6 + balls);
  const ballsLeft = Math.max(0, 120 - ballsBowled);
  const crr = ((chaseForm.current_score * 6) / ballsBowled).toFixed(2);
  const rrr = ballsLeft > 0 ? ((runsLeft * 6) / ballsLeft).toFixed(2) : "0.00";

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <div style={styles.badge}>AI Cricket Analytics • T20</div>
        <h1 style={styles.title}>Match Win & Score Predictor</h1>
        <p style={styles.subtitle}>Pre-Match Toss • 1st Innings Score • 2nd Innings Chase</p>

        <datalist id="teams-list">
          {TEAMS.map((t) => <option key={t} value={t} />)}
        </datalist>
        <datalist id="cities-list">
          {CITIES.map((c) => <option key={c} value={c} />)}
        </datalist>

        {/* 3 Mode Tabs */}
        <div style={styles.tabs}>
          <button
            type="button"
            onClick={() => { setActiveTab("prematch"); setError(""); }}
            style={{ ...styles.tab, ...(activeTab === "prematch" ? styles.tabActive : {}) }}
          >
            Pre-Match (Toss)
          </button>
          <button
            type="button"
            onClick={() => { setActiveTab("first"); setError(""); }}
            style={{ ...styles.tab, ...(activeTab === "first" ? styles.tabActive : {}) }}
          >
            1st Innings
          </button>
          <button
            type="button"
            onClick={() => { setActiveTab("chase"); setError(""); }}
            style={{ ...styles.tab, ...(activeTab === "chase" ? styles.tabActive : {}) }}
          >
            2nd Innings Chase
          </button>
        </div>

        {/* TAB 1: PRE-MATCH (TOSS) */}
        {activeTab === "prematch" && (
          <form onSubmit={handlePmSubmit} style={styles.form}>
            <div style={styles.teamRow}>
              <div style={styles.field}>
                <label style={styles.label}>Team 1</label>
                <input
                  list="teams-list"
                  style={styles.input}
                  value={pmForm.team1}
                  onChange={(e) => setPmForm({ ...pmForm, team1: e.target.value })}
                  required
                />
              </div>
              <button
                type="button"
                title="Swap Teams"
                style={styles.swapBtn}
                onClick={() => setPmForm({ ...pmForm, team1: pmForm.team2, team2: pmForm.team1 })}
              >
                ⇄
              </button>
              <div style={styles.field}>
                <label style={styles.label}>Team 2</label>
                <input
                  list="teams-list"
                  style={styles.input}
                  value={pmForm.team2}
                  onChange={(e) => setPmForm({ ...pmForm, team2: e.target.value })}
                  required
                />
              </div>
            </div>

            <div style={styles.row}>
              <div style={styles.field}>
                <label style={styles.label}>Host City / Venue</label>
                <input
                  list="cities-list"
                  style={styles.input}
                  value={pmForm.city}
                  onChange={(e) => setPmForm({ ...pmForm, city: e.target.value })}
                  required
                />
              </div>
              <div style={styles.field}>
                <label style={styles.label}>Toss Winner</label>
                <select
                  style={styles.input}
                  value={pmForm.toss_winner}
                  onChange={(e) => setPmForm({ ...pmForm, toss_winner: e.target.value })}
                >
                  <option value={pmForm.team1}>{normalizeTeam(pmForm.team1) || "Team 1"}</option>
                  <option value={pmForm.team2}>{normalizeTeam(pmForm.team2) || "Team 2"}</option>
                </select>
              </div>
            </div>

            <div style={styles.field}>
              <label style={styles.label}>Toss Decision</label>
              <select
                style={styles.input}
                value={pmForm.toss_decision}
                onChange={(e) => setPmForm({ ...pmForm, toss_decision: e.target.value })}
              >
                <option value="field">Elects to Bowl / Field First</option>
                <option value="bat">Elects to Bat First</option>
              </select>
            </div>

            <button type="submit" disabled={loading} style={styles.button}>
              {loading ? "Calculating..." : "Predict Pre-Match Winner"}
            </button>

            {pmResult && (
              <div style={styles.resultBox}>
                <div style={styles.probHeader}>
                  <div>
                    <div style={styles.teamName}>{pmForm.team1}</div>
                    <div style={{ ...styles.probNum, color: "#22c55e" }}>{pmResult.team1_win_prob}%</div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div style={styles.teamName}>{pmForm.team2}</div>
                    <div style={{ ...styles.probNum, color: "#ef4444" }}>{pmResult.team2_win_prob}%</div>
                  </div>
                </div>
                <div style={styles.barBg}>
                  <div style={{ ...styles.barFill, width: `${pmResult.team1_win_prob}%` }} />
                </div>
              </div>
            )}
          </form>
        )}

        {/* TAB 2: 1ST INNINGS PROJECTED SCORE */}
        {activeTab === "first" && (
          <form onSubmit={handleF1Submit} style={styles.form}>
            <div style={styles.teamRow}>
              <div style={styles.field}>
                <label style={styles.label}>Batting Team</label>
                <input
                  list="teams-list"
                  style={styles.input}
                  value={f1Form.batting_team}
                  onChange={(e) => setF1Form({ ...f1Form, batting_team: e.target.value })}
                  required
                />
              </div>
              <button
                type="button"
                title="Swap Teams"
                style={styles.swapBtn}
                onClick={() => setF1Form({ ...f1Form, batting_team: f1Form.bowling_team, bowling_team: f1Form.batting_team })}
              >
                ⇄
              </button>
              <div style={styles.field}>
                <label style={styles.label}>Bowling Team</label>
                <input
                  list="teams-list"
                  style={styles.input}
                  value={f1Form.bowling_team}
                  onChange={(e) => setF1Form({ ...f1Form, bowling_team: e.target.value })}
                  required
                />
              </div>
            </div>

            <div style={styles.field}>
              <label style={styles.label}>Host City / Venue</label>
              <input
                list="cities-list"
                style={styles.input}
                value={f1Form.city}
                onChange={(e) => setF1Form({ ...f1Form, city: e.target.value })}
                required
              />
            </div>

            <div style={styles.row3}>
              <div style={styles.field}>
                <label style={styles.label}>Current Score</label>
                <input
                  type="number"
                  style={styles.input}
                  value={f1Form.current_score}
                  onChange={(e) => setF1Form({ ...f1Form, current_score: Number(e.target.value) })}
                  required
                />
              </div>
              <div style={styles.field}>
                <label style={styles.label}>Overs (e.g. 11.4)</label>
                <input
                  type="number"
                  step="0.1"
                  max="20"
                  style={styles.input}
                  value={f1Form.overs_completed}
                  onChange={(e) => setF1Form({ ...f1Form, overs_completed: Number(e.target.value) })}
                  required
                />
              </div>
              <div style={styles.field}>
                <label style={styles.label}>Wickets Out</label>
                <input
                  type="number"
                  min="0"
                  max="10"
                  style={styles.input}
                  value={f1Form.wickets_fallen}
                  onChange={(e) => setF1Form({ ...f1Form, wickets_fallen: Number(e.target.value) })}
                  required
                />
              </div>
            </div>

            <button type="submit" disabled={loading} style={styles.button}>
              {loading ? "Calculating..." : "Predict 1st Innings Score"}
            </button>

            {f1Result && (
              <div style={{ ...styles.resultBox, textAlign: "center" }}>
                <div style={styles.teamName}>{f1Form.batting_team} Projected Total</div>
                <div style={{ fontSize: "38px", fontWeight: "800", color: "#4ade80", margin: "6px 0" }}>
                  {f1Result.projected_score} Runs
                </div>
                <div style={{ fontSize: "13px", color: "#94a3b8" }}>
                  Realistic Range: <strong>{f1Result.min_score} – {f1Result.max_score}</strong> runs
                </div>
              </div>
            )}
          </form>
        )}

        {/* TAB 3: 2ND INNINGS CHASE */}
        {activeTab === "chase" && (
          <form onSubmit={handleChaseSubmit} style={styles.form}>
            <div style={styles.teamRow}>
              <div style={styles.field}>
                <label style={styles.label}>Batting Team (Chasing)</label>
                <input
                  list="teams-list"
                  style={styles.input}
                  value={chaseForm.batting_team}
                  onChange={(e) => setChaseForm({ ...chaseForm, batting_team: e.target.value })}
                  required
                />
              </div>
              <button
                type="button"
                title="Swap Teams"
                style={styles.swapBtn}
                onClick={() => setChaseForm({ ...chaseForm, batting_team: chaseForm.bowling_team, bowling_team: chaseForm.batting_team })}
              >
                ⇄
              </button>
              <div style={styles.field}>
                <label style={styles.label}>Bowling Team</label>
                <input
                  list="teams-list"
                  style={styles.input}
                  value={chaseForm.bowling_team}
                  onChange={(e) => setChaseForm({ ...chaseForm, bowling_team: e.target.value })}
                  required
                />
              </div>
            </div>

            <div style={styles.row}>
              <div style={styles.field}>
                <label style={styles.label}>Host City / Venue</label>
                <input
                  list="cities-list"
                  style={styles.input}
                  value={chaseForm.city}
                  onChange={(e) => setChaseForm({ ...chaseForm, city: e.target.value })}
                  required
                />
              </div>
              <div style={styles.field}>
                <label style={styles.label}>Target Runs</label>
                <input
                  type="number"
                  style={styles.input}
                  value={chaseForm.target_runs}
                  onChange={(e) => setChaseForm({ ...chaseForm, target_runs: Number(e.target.value) })}
                  required
                />
              </div>
            </div>

            <div style={styles.row3}>
              <div style={styles.field}>
                <label style={styles.label}>Current Score</label>
                <input
                  type="number"
                  style={styles.input}
                  value={chaseForm.current_score}
                  onChange={(e) => setChaseForm({ ...chaseForm, current_score: Number(e.target.value) })}
                  required
                />
              </div>
              <div style={styles.field}>
                <label style={styles.label}>Overs (e.g. 12.2)</label>
                <input
                  type="number"
                  step="0.1"
                  max="20"
                  style={styles.input}
                  value={chaseForm.overs_completed}
                  onChange={(e) => setChaseForm({ ...chaseForm, overs_completed: Number(e.target.value) })}
                  required
                />
              </div>
              <div style={styles.field}>
                <label style={styles.label}>Wickets Out</label>
                <input
                  type="number"
                  min="0"
                  max="10"
                  style={styles.input}
                  value={chaseForm.wickets_fallen}
                  onChange={(e) => setChaseForm({ ...chaseForm, wickets_fallen: Number(e.target.value) })}
                  required
                />
              </div>
            </div>

            <div style={styles.statsStrip}>
              <span>Need <strong>{runsLeft}</strong> runs in <strong>{ballsLeft}</strong> balls</span>
              <span>CRR: <strong>{crr}</strong> | RRR: <strong>{rrr}</strong></span>
            </div>

            <button type="submit" disabled={loading} style={styles.button}>
              {loading ? "Calculating..." : "Predict Win Probability"}
            </button>

            {chaseResult && (
              <div style={styles.resultBox}>
                <div style={styles.probHeader}>
                  <div>
                    <div style={styles.teamName}>{chaseForm.batting_team}</div>
                    <div style={{ ...styles.probNum, color: "#22c55e" }}>{chaseResult.batting_win_prob}%</div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div style={styles.teamName}>{chaseForm.bowling_team}</div>
                    <div style={{ ...styles.probNum, color: "#ef4444" }}>{chaseResult.bowling_win_prob}%</div>
                  </div>
                </div>
                <div style={styles.barBg}>
                  <div style={{ ...styles.barFill, width: `${chaseResult.batting_win_prob}%` }} />
                </div>
              </div>
            )}
          </form>
        )}

        {error && <p style={styles.error}>{error}</p>}
      </div>
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    background: "#0f172a",
    color: "#f8fafc",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "20px",
    fontFamily: "system-ui, -apple-system, sans-serif",
  },
  card: {
    width: "100%",
    maxWidth: "560px",
    background: "#1e293b",
    borderRadius: "16px",
    padding: "26px",
    boxShadow: "0 20px 40px rgba(0,0,0,0.4)",
    border: "1px solid #334155",
  },
  badge: {
    display: "inline-block",
    background: "rgba(34, 197, 94, 0.15)",
    color: "#4ade80",
    fontSize: "12px",
    fontWeight: "600",
    padding: "4px 10px",
    borderRadius: "99px",
    marginBottom: "10px",
  },
  title: { margin: "0 0 4px", fontSize: "23px", fontWeight: "700" },
  subtitle: { margin: "0 0 18px", fontSize: "13px", color: "#94a3b8" },
  tabs: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr 1fr",
    gap: "6px",
    background: "#0f172a",
    padding: "5px",
    borderRadius: "10px",
    marginBottom: "18px",
  },
  tab: {
    padding: "9px 6px",
    borderRadius: "7px",
    border: "none",
    background: "transparent",
    color: "#94a3b8",
    fontSize: "12px",
    fontWeight: "600",
    cursor: "pointer",
  },
  tabActive: {
    background: "#22c55e",
    color: "#052e16",
  },
  form: { display: "flex", flexDirection: "column", gap: "14px" },
  teamRow: { display: "grid", gridTemplateColumns: "1fr auto 1fr", gap: "8px", alignItems: "end" },
  swapBtn: {
    padding: "9px 11px",
    borderRadius: "8px",
    border: "1px solid #475569",
    background: "#0f172a",
    color: "#4ade80",
    fontSize: "15px",
    cursor: "pointer",
  },
  row: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" },
  row3: { display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "12px" },
  field: { display: "flex", flexDirection: "column", gap: "6px" },
  label: { fontSize: "12px", color: "#cbd5e1", fontWeight: "500" },
  input: {
    padding: "10px 12px",
    borderRadius: "8px",
    border: "1px solid #475569",
    background: "#0f172a",
    color: "#fff",
    fontSize: "14px",
    outline: "none",
  },
  statsStrip: {
    display: "flex",
    justifyContent: "space-between",
    background: "#0f172a",
    padding: "10px 14px",
    borderRadius: "8px",
    fontSize: "13px",
    color: "#94a3b8",
  },
  button: {
    marginTop: "4px",
    padding: "13px",
    borderRadius: "10px",
    border: "none",
    background: "#22c55e",
    color: "#052e16",
    fontWeight: "700",
    fontSize: "15px",
    cursor: "pointer",
  },
  error: { color: "#f87171", fontSize: "13px", marginTop: "12px", textAlign: "center" },
  resultBox: {
    marginTop: "18px",
    padding: "18px",
    background: "#0f172a",
    borderRadius: "12px",
    border: "1px solid #334155",
  },
  probHeader: { display: "flex", justifyContent: "space-between", marginBottom: "10px" },
  teamName: { fontSize: "13px", color: "#94a3b8" },
  probNum: { fontSize: "26px", fontWeight: "800" },
  barBg: { height: "14px", background: "#ef4444", borderRadius: "99px", overflow: "hidden" },
  barFill: { height: "100%", background: "#22c55e", transition: "width 0.4s ease" },
};
