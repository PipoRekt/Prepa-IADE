import { useState } from "react";

// ── Constants ──────────────────────────────────────────────────────────────────
const MATIERES = [
  { id: "anatomie", label: "Anatomie & Physiologie", icon: "🫀", color: "#C8102E", themes: ["Système cardiovasculaire","Système respiratoire","Système nerveux","Système rénal","Hématologie"] },
  { id: "pharmacologie", label: "Pharmacologie", icon: "💊", color: "#003087", themes: ["Agents anesthésiques intraveineux","Morphiniques et analgésiques","Curares","Agents halogénés","Vasopresseurs et inotropes"] },
  { id: "anesthesie", label: "Anesthésie & Réanimation", icon: "🫁", color: "#8B1A1A", themes: ["Ventilation mécanique","Monitorage peropératoire","Anesthésie locorégionale","Choc et défaillance","Période post-opératoire"] },
];

const MODES = [
  { id: "qcm",      label: "QCM",               icon: "☑",  desc: "4 propositions, 1 bonne réponse" },
  { id: "ouvert",   label: "Question ouverte",   icon: "✏",  desc: "Réponse rédigée évaluée par l'IA" },
  { id: "clinique", label: "Cas clinique",        icon: "🩺", desc: "Scénario patient + questions" },
  { id: "fiches",   label: "Fiches de révision",  icon: "📋", desc: "Résumés thématiques générés par l'IA" },
  { id: "examen",   label: "Mode Examen",         icon: "🎓", desc: "~10 questions mixtes + score final" },
];

const NIVEAUX = ["Facile", "Intermédiaire", "Expert"];
const EXAM_SEQUENCE = ["qcm","qcm","qcm","ouvert","ouvert","ouvert","clinique","clinique","clinique"];

const SYSTEM_PROMPT = `Tu es un formateur expert pour le concours IADE (Infirmier Anesthésiste Diplômé d'État) en France. Tu génères du contenu pédagogique rigoureux. Réponds UNIQUEMENT en JSON valide, sans backticks ni commentaires.`;

// ── API ────────────────────────────────────────────────────────────────────────
async function callClaude(prompt) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1500,
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: prompt }],
    }),
  });
  const data = await res.json();
  const text = data.content?.map(b => b.text || "").join("") || "";
  return JSON.parse(text.replace(/```json|```/g, "").trim());
}

const rnd = arr => arr[Math.floor(Math.random() * arr.length)];
const randNiveau = () => rnd(NIVEAUX);
const randTheme  = id => rnd(MATIERES.find(x => x.id === id).themes);

function buildQCMPrompt(mat, niv, th) {
  return `QCM niveau "${niv}" thème "${th}" matière "${mat}" concours IADE.
JSON: {"question":"...","options":["A. ...","B. ...","C. ...","D. ..."],"correct":0,"explication":"...","niveau":"${niv}","theme":"${th}"}`;
}
function buildOpenPrompt(mat, niv, th) {
  return `Question ouverte niveau "${niv}" thème "${th}" matière "${mat}" concours IADE.
JSON: {"question":"...","reponse_attendue":"...","points_cles":["...","...","..."],"niveau":"${niv}","theme":"${th}"}`;
}
function buildCliniquePrompt(mat, niv) {
  return `Cas clinique niveau "${niv}" matière "${mat}" concours IADE, 3 questions progressives.
JSON: {"titre":"...","scenario":"...","questions":[{"question":"...","reponse":"..."},{"question":"...","reponse":"..."},{"question":"...","reponse":"..."}],"niveau":"${niv}","enseignements":["...","..."]}`;
}
function buildFichePrompt(mat, th) {
  return `Fiche de révision "${th}" matière "${mat}" concours IADE.
JSON: {"titre":"...","theme":"${th}","points_essentiels":[{"titre":"...","contenu":"..."},{"titre":"...","contenu":"..."},{"titre":"...","contenu":"..."},{"titre":"...","contenu":"..."}],"a_retenir":["...","...","..."],"pieges":["...","..."]}`;
}
function buildEvalPrompt(question, reponse, attendue) {
  return `Évalue réponse concours IADE.
Question: "${question}"
Attendu: "${attendue}"
Candidat: "${reponse}"
JSON: {"score":5,"feedback":"...","points_manquants":["...","..."]}`;
}

// ── Progress ───────────────────────────────────────────────────────────────────
function useProgress() {
  const [prog, setProg] = useState(() => {
    try { return JSON.parse(localStorage.getItem("iade_prog_v3") || "{}"); } catch { return {}; }
  });
  const save = (matiereId, correct) => setProg(prev => {
    const m = prev[matiereId] || { total: 0, correct: 0 };
    const next = { ...prev, [matiereId]: { total: m.total + 1, correct: m.correct + (correct ? 1 : 0) } };
    try { localStorage.setItem("iade_prog_v3", JSON.stringify(next)); } catch {}
    return next;
  });
  const reset = () => { try { localStorage.removeItem("iade_prog_v3"); } catch {} setProg({}); };
  return [prog, save, reset];
}

// ── UI Atoms ───────────────────────────────────────────────────────────────────
function Badge({ label, color }) {
  return <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1, textTransform: "uppercase", color, border: `1px solid ${color}60`, borderRadius: 4, padding: "2px 7px" }}>{label}</span>;
}
function Bar({ value, max, color, height = 5 }) {
  const pct = max ? Math.round((value / max) * 100) : 0;
  return (
    <div style={{ background: "#111120", borderRadius: 3, height, overflow: "hidden" }}>
      <div style={{ width: `${pct}%`, height: "100%", background: color, transition: "width 0.6s ease", borderRadius: 3 }} />
    </div>
  );
}
function Spin({ color }) {
  return (<><style>{`@keyframes sp{to{transform:rotate(360deg)}}`}</style><div style={{ width: 30, height: 30, border: `3px solid ${color}30`, borderTopColor: color, borderRadius: "50%", animation: "sp 0.7s linear infinite", margin: "0 auto" }} /></>);
}
function Btn({ children, onClick, disabled, color = "#C8102E", variant = "fill", small }) {
  const base = { border: "none", borderRadius: 8, cursor: disabled ? "default" : "pointer", fontWeight: 700, fontFamily: "inherit", transition: "all 0.15s", fontSize: small ? 12 : 14 };
  const s = variant === "fill"
    ? { ...base, background: disabled ? "#1a1a2e" : color, color: "#fff", padding: small ? "7px 14px" : "12px 26px", opacity: disabled ? 0.5 : 1 }
    : { ...base, background: "transparent", border: `1px solid ${color}50`, color, padding: small ? "6px 12px" : "10px 22px" };
  return <button style={s} onClick={disabled ? undefined : onClick}>{children}</button>;
}

// ── QCM ───────────────────────────────────────────────────────────────────────
function QCMView({ data, color, onResult, examMode }) {
  const [sel, setSel] = useState(null);
  const [rev, setRev] = useState(false);
  return (
    <div>
      {!examMode && <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
        <Badge label={data.niveau} color={data.niveau === "Expert" ? "#C8102E" : data.niveau === "Intermédiaire" ? "#d4a017" : "#2a9a5a"} />
        <Badge label={data.theme} color="#888" />
      </div>}
      <p style={{ color: "#e8e8f0", fontFamily: "'Crimson Text',Georgia,serif", fontSize: 18, lineHeight: 1.65, marginBottom: 20 }}>{data.question}</p>
      <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
        {data.options.map((opt, i) => {
          let bg = "#0d0d1a", border = "#252535", col = "#bbb";
          if (rev) {
            if (i === data.correct) { bg = "#0a2016"; border = "#1a6a3a"; col = "#5fd99a"; }
            else if (i === sel) { bg = "#1e0a0a"; border = "#6a1a1a"; col = "#ff7070"; }
          } else if (sel === i) { bg = `${color}18`; border = color; col = "#fff"; }
          return <button key={i} onClick={() => !rev && setSel(i)} style={{ background: bg, border: `1px solid ${border}`, borderRadius: 8, padding: "11px 15px", cursor: rev ? "default" : "pointer", color: col, textAlign: "left", fontSize: 14, transition: "all 0.12s", fontFamily: "inherit" }}>{opt}</button>;
        })}
      </div>
      {!rev
        ? <div style={{ marginTop: 18 }}><Btn onClick={() => setRev(true)} disabled={sel === null} color={color}>Valider</Btn></div>
        : <div style={{ marginTop: 18, background: "#0a160f", border: "1px solid #1a3a22", borderRadius: 10, padding: 16 }}>
            <div style={{ color: "#5fd99a", fontWeight: 700, fontSize: 12, marginBottom: 6, textTransform: "uppercase", letterSpacing: 1 }}>💡 Explication</div>
            <p style={{ color: "#a0c8a8", fontSize: 14, lineHeight: 1.6, margin: "0 0 14px" }}>{data.explication}</p>
            <Btn onClick={() => onResult(sel === data.correct)} color={color}>{examMode ? "Question suivante →" : "Suivant →"}</Btn>
          </div>
      }
    </div>
  );
}

// ── Open ───────────────────────────────────────────────────────────────────────
function OpenView({ data, color, onResult, examMode }) {
  const [ans, setAns] = useState("");
  const [ev, setEv] = useState(null);
  const [loading, setLoading] = useState(false);
  const handleEval = async () => {
    if (!ans.trim()) return;
    setLoading(true);
    try { setEv(await callClaude(buildEvalPrompt(data.question, ans, data.reponse_attendue))); }
    catch { setEv({ score: 0, feedback: "Erreur.", points_manquants: [] }); }
    setLoading(false);
  };
  const sc = ev ? (ev.score >= 7 ? "#5fd99a" : ev.score >= 4 ? "#ffd966" : "#ff7070") : color;
  return (
    <div>
      {!examMode && <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
        <Badge label={data.niveau} color={data.niveau === "Expert" ? "#C8102E" : data.niveau === "Intermédiaire" ? "#d4a017" : "#2a9a5a"} />
        <Badge label={data.theme} color="#888" />
      </div>}
      <p style={{ color: "#e8e8f0", fontFamily: "'Crimson Text',Georgia,serif", fontSize: 18, lineHeight: 1.65, marginBottom: 20 }}>{data.question}</p>
      {!ev ? (
        <>
          <textarea value={ans} onChange={e => setAns(e.target.value)} placeholder="Rédigez votre réponse…" style={{ width: "100%", minHeight: 130, background: "#0d0d1a", border: "1px solid #252535", borderRadius: 8, color: "#e8e8f0", padding: 13, fontSize: 14, lineHeight: 1.6, fontFamily: "inherit", resize: "vertical", boxSizing: "border-box", outline: "none" }} />
          <div style={{ marginTop: 12 }}>{loading ? <Spin color={color} /> : <Btn onClick={handleEval} disabled={!ans.trim()} color={color}>Soumettre</Btn>}</div>
        </>
      ) : (
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 16 }}>
            <div style={{ fontSize: 36, fontWeight: 900, color: sc, fontFamily: "monospace" }}>{ev.score}/10</div>
            <div style={{ flex: 1 }}><Bar value={ev.score} max={10} color={sc} height={6} /></div>
          </div>
          <div style={{ background: "#0d0d1a", border: "1px solid #252535", borderRadius: 8, padding: 14, marginBottom: 10 }}>
            <p style={{ color: "#ccc", fontSize: 14, lineHeight: 1.6, margin: 0 }}>{ev.feedback}</p>
          </div>
          {ev.points_manquants?.length > 0 && (
            <div style={{ background: "#180a0a", border: "1px solid #3a1212", borderRadius: 8, padding: 14, marginBottom: 10 }}>
              {ev.points_manquants.map((p, i) => <div key={i} style={{ color: "#ffaaaa", fontSize: 13, marginBottom: 4 }}>• {p}</div>)}
            </div>
          )}
          <div style={{ background: "#0a1608", border: "1px solid #1a3218", borderRadius: 8, padding: 14, marginBottom: 16 }}>
            <div style={{ color: "#5fd99a", fontSize: 11, textTransform: "uppercase", letterSpacing: 1, marginBottom: 6, fontWeight: 700 }}>Réponse de référence</div>
            <p style={{ color: "#9dc8a0", fontSize: 13, lineHeight: 1.6, margin: 0 }}>{data.reponse_attendue}</p>
          </div>
          <Btn onClick={() => onResult(ev.score >= 6, ev.score)} color={color}>{examMode ? "Question suivante →" : "Suivant →"}</Btn>
        </div>
      )}
    </div>
  );
}

// ── Clinique ───────────────────────────────────────────────────────────────────
function CliniqueView({ data, color, onNext, examMode }) {
  const [rev, setRev] = useState([false, false, false]);
  const [ans, setAns] = useState(["", "", ""]);
  const allRev = rev.every(Boolean);
  return (
    <div>
      {!examMode && <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
        <Badge label="Cas clinique" color={color} />
        <Badge label={data.niveau} color={data.niveau === "Expert" ? "#C8102E" : data.niveau === "Intermédiaire" ? "#d4a017" : "#2a9a5a"} />
      </div>}
      <h3 style={{ color: "#e8e8f0", fontFamily: "'Crimson Text',Georgia,serif", fontSize: 18, margin: "0 0 14px", fontWeight: 600 }}>{data.titre}</h3>
      <div style={{ background: "#0a0f1a", border: `1px solid ${color}30`, borderRadius: 10, padding: 16, marginBottom: 20 }}>
        <div style={{ color: color, fontSize: 11, textTransform: "uppercase", letterSpacing: 1, fontWeight: 700, marginBottom: 8 }}>🩺 Scénario</div>
        <p style={{ color: "#ccd4e8", fontSize: 14, lineHeight: 1.7, margin: 0 }}>{data.scenario}</p>
      </div>
      {data.questions.map((q, i) => (
        <div key={i} style={{ marginBottom: 14, background: "#0d0d1a", border: "1px solid #222232", borderRadius: 10, padding: 16 }}>
          <div style={{ color: "#666", fontSize: 11, textTransform: "uppercase", letterSpacing: 1, marginBottom: 8, fontWeight: 700 }}>Question {i + 1}</div>
          <p style={{ color: "#e0e0f0", fontFamily: "'Crimson Text',Georgia,serif", fontSize: 16, lineHeight: 1.6, margin: "0 0 12px" }}>{q.question}</p>
          {!rev[i] ? (
            <>
              <textarea value={ans[i]} onChange={e => { const a = [...ans]; a[i] = e.target.value; setAns(a); }} placeholder="Votre réponse…" style={{ width: "100%", minHeight: 70, background: "#080812", border: "1px solid #1a1a2e", borderRadius: 7, color: "#e8e8f0", padding: 10, fontSize: 13, fontFamily: "inherit", resize: "vertical", boxSizing: "border-box", outline: "none", marginBottom: 10 }} />
              <Btn onClick={() => { const r = [...rev]; r[i] = true; setRev(r); }} disabled={!ans[i].trim()} color={color} small>Voir la correction</Btn>
            </>
          ) : (
            <div style={{ background: "#0a1608", border: "1px solid #1a3218", borderRadius: 8, padding: 13 }}>
              <div style={{ color: "#5fd99a", fontSize: 11, textTransform: "uppercase", letterSpacing: 1, marginBottom: 6, fontWeight: 700 }}>Réponse attendue</div>
              <p style={{ color: "#9dc8a0", fontSize: 13, lineHeight: 1.6, margin: 0 }}>{q.reponse}</p>
            </div>
          )}
        </div>
      ))}
      {allRev && (
        <div style={{ background: "#0f0a18", border: `1px solid ${color}40`, borderRadius: 10, padding: 16, marginBottom: 16 }}>
          <div style={{ color: color, fontSize: 11, textTransform: "uppercase", letterSpacing: 1, fontWeight: 700, marginBottom: 10 }}>📌 Enseignements clés</div>
          {data.enseignements.map((e, i) => <div key={i} style={{ color: "#c8b8e8", fontSize: 13, marginBottom: 6 }}>• {e}</div>)}
          <div style={{ marginTop: 14 }}><Btn onClick={() => onNext(true)} color={color}>{examMode ? "Question suivante →" : "Cas suivant →"}</Btn></div>
        </div>
      )}
    </div>
  );
}

// ── Fiche ──────────────────────────────────────────────────────────────────────
function FicheView({ data, color }) {
  return (
    <div>
      <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
        <Badge label="Fiche" color={color} />
        <Badge label={data.theme} color="#888" />
      </div>
      <h2 style={{ color: "#e8e8f0", fontFamily: "'Crimson Text',Georgia,serif", fontSize: 20, margin: "0 0 20px", fontWeight: 600 }}>{data.titre}</h2>
      <div style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 18 }}>
        {data.points_essentiels.map((pt, i) => (
          <div key={i} style={{ background: "#0d0d1a", border: `1px solid ${color}25`, borderRadius: 10, padding: 15 }}>
            <div style={{ color, fontWeight: 700, fontSize: 13, marginBottom: 7 }}>{pt.titre}</div>
            <p style={{ color: "#c0c0d8", fontSize: 14, lineHeight: 1.65, margin: 0 }}>{pt.contenu}</p>
          </div>
        ))}
      </div>
      <div style={{ background: "#0a1208", border: "1px solid #1a3020", borderRadius: 10, padding: 15, marginBottom: 12 }}>
        <div style={{ color: "#5fd99a", fontWeight: 700, fontSize: 12, textTransform: "uppercase", letterSpacing: 1, marginBottom: 10 }}>⭐ À retenir</div>
        {data.a_retenir.map((r, i) => <div key={i} style={{ color: "#9ac8a0", fontSize: 13, marginBottom: 5 }}>✓ {r}</div>)}
      </div>
      <div style={{ background: "#180a0a", border: "1px solid #3a1010", borderRadius: 10, padding: 15 }}>
        <div style={{ color: "#ff8888", fontWeight: 700, fontSize: 12, textTransform: "uppercase", letterSpacing: 1, marginBottom: 10 }}>⚠️ Pièges classiques</div>
        {data.pieges.map((p, i) => <div key={i} style={{ color: "#ffaaaa", fontSize: 13, marginBottom: 5 }}>• {p}</div>)}
      </div>
    </div>
  );
}

// ── Exam Mode ──────────────────────────────────────────────────────────────────
// Sequence: 3 QCM + 3 ouvert + 3 clinique = 9 épreuves
// Each épreuve is generated one at a time

function ExamSetup({ onStart }) {
  const [mat, setMat] = useState(null);
  return (
    <div>
      <div style={{ textAlign: "center", marginBottom: 28 }}>
        <div style={{ fontSize: 40, marginBottom: 10 }}>🎓</div>
        <h2 style={{ color: "#e8e8f0", fontFamily: "'Crimson Text',Georgia,serif", fontSize: 22, margin: "0 0 8px" }}>Mode Examen</h2>
        <p style={{ color: "#666", fontSize: 14, margin: 0 }}>9 épreuves mixtes — 3 QCM · 3 questions ouvertes · 3 cas cliniques<br />Difficulté variable · Score final détaillé</p>
      </div>
      <div style={{ marginBottom: 20 }}>
        <div style={{ color: "#666", fontSize: 12, textTransform: "uppercase", letterSpacing: 1, marginBottom: 10, fontWeight: 700 }}>Choisir la matière</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {[{ id: "mixte", label: "Toutes matières", icon: "🔀", color: "#6a4fa0" }, ...MATIERES].map(m => (
            <button key={m.id} onClick={() => setMat(m.id)} style={{ background: mat === m.id ? `${m.color}20` : "#0d0d1a", border: `1px solid ${mat === m.id ? m.color : "#252535"}`, borderRadius: 10, padding: "13px 16px", cursor: "pointer", textAlign: "left", display: "flex", alignItems: "center", gap: 12, transition: "all 0.15s" }}>
              <span style={{ fontSize: 18 }}>{m.icon}</span>
              <span style={{ color: "#e0e0f0", fontSize: 14, fontWeight: 600 }}>{m.label}</span>
              {mat === m.id && <span style={{ marginLeft: "auto", color: m.color, fontSize: 16 }}>✓</span>}
            </button>
          ))}
        </div>
      </div>
      <Btn onClick={() => mat && onStart(mat)} disabled={!mat} color="#6a4fa0">Commencer l'examen</Btn>
    </div>
  );
}

function ExamRunner({ matiereId, onFinish, saveResult }) {
  const sequence = [...EXAM_SEQUENCE]; // 9 items
  const [idx, setIdx] = useState(0);
  const [content, setContent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [scores, setScores] = useState([]); // [{type, correct, score, theme, niveau}]
  const EXAM_COLOR = "#6a4fa0";

  const getMat = () => {
    if (matiereId === "mixte") return rnd(MATIERES);
    return MATIERES.find(x => x.id === matiereId);
  };

  const loadStep = async (i) => {
    setLoading(true); setError(null); setContent(null);
    try {
      const mat = getMat();
      const niv = randNiveau();
      const th = randTheme(mat.id);
      const type = sequence[i];
      let data;
      if (type === "qcm") data = await callClaude(buildQCMPrompt(mat.label, niv, th));
      else if (type === "ouvert") data = await callClaude(buildOpenPrompt(mat.label, niv, th));
      else data = await callClaude(buildCliniquePrompt(mat.label, niv));
      setContent({ ...data, _type: type, _mat: mat.id, _matLabel: mat.label });
    } catch { setError("Erreur. Réessayez."); }
    setLoading(false);
  };

  useState(() => { loadStep(0); }, []);
  // eslint-disable-next-line
  const [started, setStarted] = useState(() => { loadStep(0); return true; });

  const handleResult = (correct, numScore) => {
    const type = sequence[idx];
    const sc = type === "qcm" ? (correct ? 10 : 0) : (numScore ?? (correct ? 8 : 3));
    const newScores = [...scores, { type, correct, score: sc, theme: content?.theme || content?.niveau || "", matiere: content?._matLabel || "" }];
    setScores(newScores);
    if (matiereId !== "mixte") saveResult(matiereId, correct);
    const next = idx + 1;
    if (next >= sequence.length) { onFinish(newScores); }
    else { setIdx(next); loadStep(next); }
  };

  const typeLabels = { qcm: "QCM", ouvert: "Question ouverte", clinique: "Cas clinique" };
  const typeIcons  = { qcm: "☑", ouvert: "✏", clinique: "🩺" };
  const currentType = sequence[idx];

  return (
    <div>
      {/* Exam progress bar */}
      <div style={{ marginBottom: 20 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <span style={{ fontSize: 16 }}>{typeIcons[currentType]}</span>
            <span style={{ color: "#aaa", fontSize: 13, fontWeight: 600 }}>{typeLabels[currentType]}</span>
          </div>
          <span style={{ color: "#666", fontSize: 12, fontFamily: "monospace" }}>{idx + 1} / {sequence.length}</span>
        </div>
        <div style={{ display: "flex", gap: 4 }}>
          {sequence.map((t, i) => {
            const done = i < scores.length;
            const current = i === idx;
            const sc = scores[i];
            const bg = done ? (sc?.correct ? "#2a6a3a" : "#6a1a1a") : current ? EXAM_COLOR : "#1a1a2e";
            return <div key={i} style={{ flex: 1, height: 6, borderRadius: 3, background: bg, transition: "all 0.3s" }} />;
          })}
        </div>
        <div style={{ display: "flex", gap: 4, marginTop: 3 }}>
          {sequence.map((t, i) => (
            <div key={i} style={{ flex: 1, fontSize: 9, textAlign: "center", color: "#333" }}>
              {typeIcons[t]}
            </div>
          ))}
        </div>
      </div>

      <div style={{ background: "#0d0d1a", border: `1px solid ${EXAM_COLOR}25`, borderRadius: 14, padding: 24, minHeight: 280 }}>
        {loading && <div style={{ textAlign: "center", padding: "50px 20px" }}><Spin color={EXAM_COLOR} /><div style={{ color: "#444", fontSize: 13, marginTop: 14 }}>Génération de l'épreuve…</div></div>}
        {error && <div style={{ color: "#ff7070", textAlign: "center", padding: 40 }}>{error}<br /><button onClick={() => loadStep(idx)} style={{ marginTop: 12, background: "none", border: "1px solid #ff7070", borderRadius: 6, color: "#ff7070", cursor: "pointer", padding: "6px 14px", fontSize: 12 }}>Réessayer</button></div>}
        {content && !loading && currentType === "qcm" && <QCMView data={content} color={EXAM_COLOR} onResult={handleResult} examMode />}
        {content && !loading && currentType === "ouvert" && <OpenView data={content} color={EXAM_COLOR} onResult={handleResult} examMode />}
        {content && !loading && currentType === "clinique" && <CliniqueView data={content} color={EXAM_COLOR} onNext={handleResult} examMode />}
      </div>
    </div>
  );
}

function ExamResults({ scores, matiereLabel, onRetry, onHome }) {
  const total = scores.reduce((a, s) => a + s.score, 0);
  const max = scores.length * 10;
  const pct = Math.round((total / max) * 100);
  const mention = pct >= 80 ? { label: "Excellent", color: "#5fd99a" } : pct >= 60 ? { label: "Bien", color: "#ffd966" } : pct >= 40 ? { label: "Passable", color: "#ffa040" } : { label: "Insuffisant", color: "#ff7070" };
  const byType = { qcm: [], ouvert: [], clinique: [] };
  scores.forEach(s => byType[s.type]?.push(s));
  const typeLabels = { qcm: "QCM", ouvert: "Questions ouvertes", clinique: "Cas cliniques" };
  const typeIcons  = { qcm: "☑", ouvert: "✏", clinique: "🩺" };

  return (
    <div>
      {/* Score header */}
      <div style={{ textAlign: "center", padding: "20px 0 28px" }}>
        <div style={{ fontSize: 48, fontWeight: 900, fontFamily: "monospace", color: mention.color, lineHeight: 1 }}>{pct}%</div>
        <div style={{ fontSize: 13, color: mention.color, fontWeight: 700, letterSpacing: 2, textTransform: "uppercase", marginTop: 6 }}>{mention.label}</div>
        <div style={{ color: "#555", fontSize: 13, marginTop: 4 }}>{total} / {max} points</div>
        <div style={{ maxWidth: 300, margin: "14px auto 0" }}>
          <Bar value={total} max={max} color={mention.color} height={8} />
        </div>
      </div>

      {/* Par type */}
      <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 20 }}>
        {["qcm", "ouvert", "clinique"].map(type => {
          const s = byType[type];
          if (!s.length) return null;
          const t = s.reduce((a, x) => a + x.score, 0);
          const m = s.length * 10;
          const p = Math.round((t / m) * 100);
          const c = p >= 70 ? "#5fd99a" : p >= 40 ? "#ffd966" : "#ff7070";
          return (
            <div key={type} style={{ background: "#0d0d1a", border: "1px solid #1a1a2e", borderRadius: 10, padding: "14px 16px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <span style={{ fontSize: 15 }}>{typeIcons[type]}</span>
                  <span style={{ color: "#ccc", fontSize: 13, fontWeight: 600 }}>{typeLabels[type]}</span>
                </div>
                <span style={{ fontFamily: "monospace", fontSize: 14, fontWeight: 700, color: c }}>{p}%</span>
              </div>
              <Bar value={t} max={m} color={c} />
              <div style={{ color: "#444", fontSize: 11, marginTop: 4 }}>{t}/{m} points</div>
            </div>
          );
        })}
      </div>

      {/* Détail */}
      <div style={{ background: "#0a0a14", border: "1px solid #181828", borderRadius: 10, padding: 14, marginBottom: 20 }}>
        <div style={{ color: "#555", fontSize: 11, textTransform: "uppercase", letterSpacing: 1, fontWeight: 700, marginBottom: 10 }}>Détail par épreuve</div>
        {scores.map((s, i) => (
          <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "7px 0", borderBottom: i < scores.length - 1 ? "1px solid #111120" : "none" }}>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <span style={{ color: "#555", fontSize: 11, fontFamily: "monospace", minWidth: 20 }}>{i + 1}.</span>
              <span style={{ fontSize: 13 }}>{typeIcons[s.type]}</span>
              <span style={{ color: "#888", fontSize: 12 }}>{typeLabels[s.type]}</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ color: s.correct ? "#5fd99a" : "#ff7070", fontSize: 12, fontFamily: "monospace", fontWeight: 700 }}>{s.score}/10</span>
              <span style={{ fontSize: 14 }}>{s.correct ? "✓" : "✗"}</span>
            </div>
          </div>
        ))}
      </div>

      <div style={{ display: "flex", gap: 10 }}>
        <Btn onClick={onRetry} color="#6a4fa0">Refaire un examen</Btn>
        <Btn onClick={onHome} color="#6a4fa0" variant="outline">Accueil</Btn>
      </div>
    </div>
  );
}

// ── Main ───────────────────────────────────────────────────────────────────────
export default function IADEPrep() {
  const [screen, setScreen]   = useState("home");
  const [matiere, setMatiere] = useState(null);
  const [mode, setMode]       = useState(null);
  const [content, setContent] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState(null);
  const [examMat, setExamMat] = useState(null);
  const [examPhase, setExamPhase] = useState("setup"); // setup | running | results
  const [examScores, setExamScores] = useState([]);
  const [prog, saveResult, resetProg] = useProgress();

  const m = MATIERES.find(x => x.id === matiere);

  const loadContent = async (mId, mMode) => {
    setLoading(true); setError(null); setContent(null);
    try {
      const mat = MATIERES.find(x => x.id === mId);
      const niv = randNiveau(), th = randTheme(mId);
      let data;
      if (mMode === "qcm")      data = await callClaude(buildQCMPrompt(mat.label, niv, th));
      else if (mMode === "ouvert")   data = await callClaude(buildOpenPrompt(mat.label, niv, th));
      else if (mMode === "clinique") data = await callClaude(buildCliniquePrompt(mat.label, niv));
      else if (mMode === "fiches")   data = await callClaude(buildFichePrompt(mat.label, th));
      setContent(data);
    } catch { setError("Erreur de génération. Réessayez."); }
    setLoading(false);
  };

  const goMode = (mId, mMode) => {
    if (mMode === "examen") { setScreen("examen"); setExamPhase("setup"); return; }
    setMatiere(mId); setMode(mMode); setScreen("quiz"); loadContent(mId, mMode);
  };

  const handleResult = (correct, numScore) => {
    if (mode !== "fiches") saveResult(matiere, correct);
    loadContent(matiere, mode);
  };

  const total = Object.values(prog).reduce((a, v) => ({ t: a.t + v.total, c: a.c + v.correct }), { t: 0, c: 0 });
  const goHome = () => { setScreen("home"); setContent(null); setExamPhase("setup"); };

  return (
    <div style={{ minHeight: "100vh", background: "#06060f", backgroundImage: "radial-gradient(ellipse at 15% 15%, #12001808 0%, transparent 55%), radial-gradient(ellipse at 85% 85%, #00081808 0%, transparent 55%)", fontFamily: "'DM Sans','Helvetica Neue',sans-serif", color: "#e8e8f0", padding: "0 16px 60px" }}>
      <link href="https://fonts.googleapis.com/css2?family=Crimson+Text:ital,wght@0,400;0,600;1,400&family=DM+Sans:wght@300;400;600;700&display=swap" rel="stylesheet" />

      {/* Header */}
      <div style={{ maxWidth: 700, margin: "0 auto", padding: "30px 0 20px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
          <div>
            {screen !== "home" && <button onClick={goHome} style={{ background: "none", border: "1px solid #252535", borderRadius: 6, color: "#777", cursor: "pointer", padding: "4px 10px", fontSize: 11, marginBottom: 10, fontFamily: "inherit" }}>← Accueil</button>}
            <div style={{ fontSize: 10, color: "#444", letterSpacing: 2.5, textTransform: "uppercase", fontWeight: 700, marginBottom: 4 }}>Concours IADE</div>
            <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, fontFamily: "'Crimson Text',Georgia,serif", letterSpacing: "-0.3px" }}>
              {screen === "home" ? "Centre de préparation"
                : screen === "examen" ? "Mode Examen 🎓"
                : m ? `${m.icon} ${m.label}` : ""}
            </h1>
          </div>
          {total.t > 0 && <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: 24, fontWeight: 700, fontFamily: "monospace", color: "#C8102E" }}>{Math.round((total.c / total.t) * 100)}%</div>
            <div style={{ fontSize: 11, color: "#555" }}>{total.t} questions</div>
          </div>}
        </div>
      </div>

      <div style={{ maxWidth: 700, margin: "0 auto" }}>

        {/* HOME */}
        {screen === "home" && (
          <div>
            {/* Exam card */}
            <button onClick={() => { setScreen("examen"); setExamPhase("setup"); }} style={{ width: "100%", marginBottom: 10, background: "#0e0a18", border: "1px solid #6a4fa040", borderRadius: 14, padding: "18px 20px", cursor: "pointer", textAlign: "left", transition: "all 0.15s" }}
              onMouseEnter={e => { e.currentTarget.style.background = "#6a4fa015"; e.currentTarget.style.borderColor = "#6a4fa0"; }}
              onMouseLeave={e => { e.currentTarget.style.background = "#0e0a18"; e.currentTarget.style.borderColor = "#6a4fa040"; }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span style={{ fontSize: 22 }}>🎓</span>
                <div>
                  <div style={{ fontFamily: "'Crimson Text',Georgia,serif", fontSize: 17, fontWeight: 600, color: "#e8e8f0" }}>Mode Examen</div>
                  <div style={{ color: "#6a4fa0", fontSize: 12 }}>9 épreuves mixtes · QCM + ouvert + cas clinique · Score final</div>
                </div>
              </div>
            </button>

            {/* Matière cards */}
            {MATIERES.map(mat => {
              const p = prog[mat.id] || { total: 0, correct: 0 };
              const pct = p.total ? Math.round((p.correct / p.total) * 100) : null;
              return (
                <div key={mat.id} style={{ marginBottom: 10, background: "#0d0d1a", border: `1px solid ${mat.color}25`, borderRadius: 14, padding: "18px 20px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <span style={{ fontSize: 20 }}>{mat.icon}</span>
                      <span style={{ fontFamily: "'Crimson Text',Georgia,serif", fontSize: 17, fontWeight: 600 }}>{mat.label}</span>
                    </div>
                    {pct !== null && <span style={{ fontFamily: "monospace", fontSize: 14, fontWeight: 700, color: mat.color }}>{pct}%</span>}
                  </div>
                  {p.total > 0 && <div style={{ marginBottom: 12 }}><Bar value={p.correct} max={p.total} color={mat.color} /><div style={{ color: "#444", fontSize: 11, marginTop: 4 }}>{p.correct}/{p.total} réussies</div></div>}
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 7 }}>
                    {MODES.filter(md => md.id !== "examen").map(md => (
                      <button key={md.id} onClick={() => goMode(mat.id, md.id)} style={{ background: "#080812", border: `1px solid ${mat.color}20`, borderRadius: 9, padding: "10px 12px", cursor: "pointer", textAlign: "left", transition: "all 0.15s" }}
                        onMouseEnter={e => { e.currentTarget.style.background = `${mat.color}12`; e.currentTarget.style.borderColor = `${mat.color}60`; }}
                        onMouseLeave={e => { e.currentTarget.style.background = "#080812"; e.currentTarget.style.borderColor = `${mat.color}20`; }}>
                        <div style={{ fontSize: 15, marginBottom: 3 }}>{md.icon}</div>
                        <div style={{ color: "#ccc", fontSize: 13, fontWeight: 600 }}>{md.label}</div>
                        <div style={{ color: "#555", fontSize: 11, lineHeight: 1.3 }}>{md.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
            {total.t > 0 && <div style={{ marginTop: 8, textAlign: "center" }}><button onClick={resetProg} style={{ background: "none", border: "1px solid #1a1a2e", borderRadius: 6, color: "#444", cursor: "pointer", padding: "6px 14px", fontSize: 11, fontFamily: "inherit" }}>Réinitialiser la progression</button></div>}
          </div>
        )}

        {/* QUIZ */}
        {screen === "quiz" && m && (
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
              <Badge label={MODES.find(x => x.id === mode)?.label || ""} color={m.color} />
              <Btn onClick={() => loadContent(matiere, mode)} color={m.color} variant="outline" small>Nouvelle question</Btn>
            </div>
            <div style={{ background: "#0d0d1a", border: `1px solid ${m.color}25`, borderRadius: 14, padding: 24, minHeight: 280 }}>
              {loading && <div style={{ textAlign: "center", padding: "50px 20px" }}><Spin color={m.color} /><div style={{ color: "#444", fontSize: 13, marginTop: 14 }}>Génération…</div></div>}
              {error && <div style={{ color: "#ff7070", textAlign: "center", padding: 40 }}>{error}<br /><button onClick={() => loadContent(matiere, mode)} style={{ marginTop: 12, background: "none", border: "1px solid #ff7070", borderRadius: 6, color: "#ff7070", cursor: "pointer", padding: "6px 14px", fontSize: 12 }}>Réessayer</button></div>}
              {content && !loading && mode === "qcm"      && <QCMView data={content} color={m.color} onResult={handleResult} />}
              {content && !loading && mode === "ouvert"   && <OpenView data={content} color={m.color} onResult={handleResult} />}
              {content && !loading && mode === "clinique" && <CliniqueView data={content} color={m.color} onNext={() => loadContent(matiere, mode)} />}
              {content && !loading && mode === "fiches"   && <div><FicheView data={content} color={m.color} /><div style={{ marginTop: 20 }}><Btn onClick={() => loadContent(matiere, mode)} color={m.color}>Nouvelle fiche →</Btn></div></div>}
            </div>
          </div>
        )}

        {/* EXAMEN */}
        {screen === "examen" && (
          <div style={{ background: "#0d0d1a", border: "1px solid #6a4fa025", borderRadius: 14, padding: 24 }}>
            {examPhase === "setup" && <ExamSetup onStart={mat => { setExamMat(mat); setExamPhase("running"); setExamScores([]); }} />}
            {examPhase === "running" && <ExamRunner key={examScores.length === 0 ? Date.now() : "running"} matiereId={examMat} saveResult={saveResult} onFinish={sc => { setExamScores(sc); setExamPhase("results"); }} />}
            {examPhase === "results" && <ExamResults scores={examScores} onRetry={() => { setExamScores([]); setExamPhase("setup"); }} onHome={goHome} />}
          </div>
        )}
      </div>
    </div>
  );
}
