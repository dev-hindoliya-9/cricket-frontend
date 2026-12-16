import { useState } from "react";

const TEAMS = [
  "India", "Australia", "England", "South Africa", "New Zealand",
  "Pakistan", "Sri Lanka", "West Indies", "Bangladesh", "Afghanistan",
  "Mumbai Indians", "Chennai Super Kings", "Royal Challengers Bengaluru",
  "Kolkata Knight Riders", "Sunrisers Hyderabad", "Rajasthan Royals",
  "Delhi Capitals", "Punjab Kings", "Gujarat Titans", "Lucknow Super Giants"
];

const CITIES = [
  "Mumbai", "Bengaluru", "Delhi", "Chennai", "Kolkata", "Hyderabad",
  "Ahmedabad", "Dubai", "Abu Dhabi", "Melbourne", "Sydney", "London",
  "Johannesburg", "Colombo", "Lahore", "Dhaka", "Barbados", "New York"
];

export default function App() {
  const [form, setForm] = useState({
    batting_team: "India",
    bowling_team: "Australia",
    city: "Mumbai",
    target_runs: 195,
    current_score: 112,
    overs_completed: 12.2,
    wickets_fallen: 3,
  });

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handlePredict = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("https://cricket-backend-ydfn.onrender.com/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error("Server error");
      const data = await res.json();
      setResult(data);
    } catch (err) {
      setError("Server abhi wake up ho raha hai, 30 second baad dubara try karein.");
    } finally {
      setLoading(false);
    }
  };

  const runsLeft = Math.max(0, form.target_runs - form.current_score);
  const fullOvers = Math.floor(form.overs_completed);
  const balls = Math.round((form.overs_completed - fullOvers) * 10);
  const ballsBowled = Math.max(1, fullOvers * 6 + balls);
  const ballsLeft = Math.max(0, 120 - ballsBowled);
  const crr = ((form.current_score * 6) / ballsBowled).toFixed(2);
  const rrr = ballsLeft > 0 ? ((runsLeft * 6) / ballsLeft).toFixed(2) : "0.00";

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <div style={styles.badge}>AI Model • 86.6% Accuracy</div>
        <h1 style={styles.title}>T20 Match Win Predictor</h1>
        <p style={styles.subtitle}>Live 2nd Innings Chase Win Probability</p>

        <datalist id="teams-list">
          {TEAMS.map((t) => <option key={t} value={t} />)}
        </datalist>
        <datalist id="cities-list">
          {CITIES.map((c) => <option key={c} value={c} />)}
        </datalist>

        <form onSubmit={handlePredict} style={styles.form}>
          <div style={styles.row}>
            <div style={styles.field}>
              <label style={styles.label}>Batting Team (Chasing)</label>
              <input
                list="teams-list"
                style={styles.input}
                value={form.batting_team}
                onChange={(e) => setForm({ ...form, batting_team: e.target.value })}
                required
              />
            </div>
            <div style={styles.field}>
              <label style={styles.label}>Bowling Team</label>
              <input
                list="teams-list"
                style={styles.input}
                value={form.bowling_team}
                onChange={(e) => setForm({ ...form, bowling_team: e.target.value })}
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
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                required
              />
            </div>
            <div style={styles.field}>
              <label style={styles.label}>Target Runs</label>
              <input
                type="number"
                style={styles.input}
                value={form.target_runs}
                onChange={(e) => setForm({ ...form, target_runs: Number(e.target.value) })}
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
                value={form.current_score}
                onChange={(e) => setForm({ ...form, current_score: Number(e.target.value) })}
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
                value={form.overs_completed}
                onChange={(e) => setForm({ ...form, overs_completed: Number(e.target.value) })}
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
                value={form.wickets_fallen}
                onChange={(e) => setForm({ ...form, wickets_fallen: Number(e.target.value) })}
                required
              />
            </div>
          </div>

          <div style={styles.statsStrip}>
            <span>Need <strong>{runsLeft}</strong> runs in <strong>{ballsLeft}</strong> balls</span>
            <span>CRR: <strong>{crr}</strong> | RRR: <strong>{rrr}</strong></span>
          </div>

          <button type="submit" disabled={loading} style={styles.button}>
            {loading ? "Calculating (First load may take ~45s)..." : "Predict Win Probability"}
          </button>
        </form>

        {error && <p style={styles.error}>{error}</p>}

        {result && (
          <div style={styles.resultBox}>
            <div style={styles.probHeader}>
              <div>
                <div style={styles.teamName}>{form.batting_team}</div>
                <div style={{ ...styles.probNum, color: "#22c55e" }}>{result.batting_win_prob}%</div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div style={styles.teamName}>{form.bowling_team}</div>
                <div style={{ ...styles.probNum, color: "#ef4444" }}>{result.bowling_win_prob}%</div>
              </div>
            </div>

            <div style={styles.barBg}>
              <div style={{ ...styles.barFill, width: `${result.batting_win_prob}%` }} />
            </div>
          </div>
        )}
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
    maxWidth: "540px",
    background: "#1e293b",
    borderRadius: "16px",
    padding: "28px",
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
  title: { margin: "0 0 4px", fontSize: "24px", fontWeight: "700" },
  subtitle: { margin: "0 0 22px", fontSize: "14px", color: "#94a3b8" },
  form: { display: "flex", flexDirection: "column", gap: "14px" },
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
    marginTop: "22px",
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