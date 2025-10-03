import React, { useState, useCallback, useEffect, useRef } from "react";
import quizDataFull from "./quiz-data.json";
const accent = "#ffb347";

const shuffleArray = (array) => {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};
const letterToIndex = { a: 0, b: 1, c: 2, d: 3 };
const getRandom25 = (data) =>
  shuffleArray(data).slice(0, 25).map((q) => {
    let correctAnswerText = q.answer;
    if (typeof q.answer === "string" && letterToIndex[q.answer.toLowerCase()] !== undefined) {
      correctAnswerText = q.options[letterToIndex[q.answer.toLowerCase()]];
    } else if (typeof q.answer === "number") {
      correctAnswerText = q.options[q.answer];
    }
    const shuffledOptions = shuffleArray([...q.options]);
    return { ...q, options: shuffledOptions, answer: correctAnswerText };
  });

const BUFFER_DURATION = 2800;

const QuizPage = ({ goHome, goReaction }) => {
  const [quizData, setQuizData] = useState(() => getRandom25(quizDataFull));
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [userAnswers, setUserAnswers] = useState(Array(25).fill(null));
  const [submitted, setSubmitted] = useState(false);
  const [score, setScore] = useState(null);
  const [showBuffer, setShowBuffer] = useState(true);
  const [fadeKey, setFadeKey] = useState(0);

  const [leaderboard, setLeaderboard] = useState(() => {
    const saved = localStorage.getItem("leaderboard");
    return saved ? JSON.parse(saved) : [];
  });
  const [reviewData, setReviewData] = useState(null);

  // Timer
  const [timer, setTimer] = useState(0);
  const [running, setRunning] = useState(false);
  const timerInterval = useRef(null);

  // Keyboard navigation
  useEffect(() => {
    const keyHandler = (e) => {
      if (e.key === "ArrowRight" && currentQuestion < quizData.length - 1) {
        handleNext();
      }
      if (e.key === "ArrowLeft" && currentQuestion > 0) {
        handlePrev();
      }
    };
    window.addEventListener("keydown", keyHandler);
    return () => window.removeEventListener("keydown", keyHandler);
  }, [currentQuestion, quizData.length]);

  useEffect(() => {
    const saved = localStorage.getItem("quizProgress");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.quizData && parsed.userAnswers) {
          setQuizData(parsed.quizData);
          setUserAnswers(parsed.userAnswers);
          setCurrentQuestion(parsed.currentQuestion || 0);
          setSubmitted(parsed.submitted || false);
          setScore(parsed.score ?? null);
        }
      } catch {}
    }
  }, []);

  useEffect(() => {
    localStorage.setItem("quizProgress", JSON.stringify({ quizData, userAnswers, currentQuestion, submitted, score }));
  }, [quizData, userAnswers, currentQuestion, submitted, score]);

  useEffect(() => {
    const t = setTimeout(() => setShowBuffer(false), BUFFER_DURATION);
    return () => clearTimeout(t);
  }, []);

  const formatTime = (seconds) => {
    const m = String(Math.floor(seconds / 60)).padStart(2, "0");
    const s = String(seconds % 60).padStart(2, "0");
    return `${m}:${s}`;
  };

  const handleSelect = (option) => {
    if (submitted) return;
    if (!running && userAnswers.every((ans) => ans === null)) {
      setRunning(true);
      timerInterval.current = setInterval(() => setTimer((t) => t + 1), 1000);
    }
    setUserAnswers((prev) => {
      const updated = [...prev];
      updated[currentQuestion] = option;
      return updated;
    });
  };

  const stopTimer = () => {
    setRunning(false);
    clearInterval(timerInterval.current);
  };

  const handleSubmit = () => {
    stopTimer();
    let correct = 0;
    quizData.forEach((q, i) => {
      if (userAnswers[i] === q.answer) correct++;
    });
    setScore(correct);
    setSubmitted(true);
    const newEntry = {
      score: correct,
      total: quizData.length,
      answers: [...userAnswers],
      questions: [...quizData],
      time: new Date().toLocaleString(),
      timeTaken: formatTime(timer)
    };
    const updatedLB = [newEntry, ...leaderboard];
    setLeaderboard(updatedLB);
    localStorage.setItem("leaderboard", JSON.stringify(updatedLB));
  };

  const handleQuestionNav = (idx) => {
    setCurrentQuestion(idx);
    setFadeKey((k) => k + 1); // triggers typing + pop animation
  };

  const handleNext = () => {
    if (currentQuestion < quizData.length - 1) {
      handleQuestionNav(currentQuestion + 1);
    }
  };

  const handlePrev = () => {
    if (currentQuestion > 0) {
      handleQuestionNav(currentQuestion - 1);
    }
  };

  const refreshQuiz = useCallback(() => {
    setQuizData(getRandom25(quizDataFull));
    setUserAnswers(Array(25).fill(null));
    setCurrentQuestion(0);
    setSubmitted(false);
    setScore(null);
    setTimer(0);
    setRunning(false);
    clearInterval(timerInterval.current);
    localStorage.removeItem("quizProgress");
  }, []);

  const refreshAll = () => {
    refreshQuiz();
    setLeaderboard([]);
    localStorage.removeItem("leaderboard");
  };

  const handleShareScore = () => {
    const text = `I scored ${score} out of ${quizData.length} on Alchemist Quiz! 🕷🔥`;
    if (navigator.share) navigator.share({ text });
    else {
      navigator.clipboard.writeText(text);
      alert("Score copied to clipboard! Share it with friends.");
    }
  };

  const optionStyle = (option) => {
    let style = {
      margin: "10px 0", padding: "14px 20px", fontSize: "1.06em",
      background: userAnswers[currentQuestion] === option ? accent : "#222",
      color: userAnswers[currentQuestion] === option ? "#222" : "#fff",
      border: `2px solid ${accent}`, borderRadius: "7px",
      cursor: submitted ? "default" : "pointer",
      fontFamily: "'Geo', sans-serif", width: "100%", textAlign: "left",
      transition: "background 0.3s, color 0.3s, transform 0.15s",
      boxShadow: userAnswers[currentQuestion] === option ? `0 0 10px ${accent}` : "none"
    };
    if (submitted) {
      if (quizData[currentQuestion].answer === option) {
        style.background = "#2e7d32";
        style.color = "#fff";
      } else if (userAnswers[currentQuestion] === option) {
        style.background = "#c62828";
        style.color = "#fff";
      }
    }
    return style;
  };

  return (
    <div style={{ background: "#000", minHeight: "100vh", fontFamily: "'Geo', sans-serif", color: "#fff" }}>
      <link href="https://fonts.googleapis.com/css2?family=Geo&display=swap" rel="stylesheet" />

      {/* NAVBAR */}
      <nav style={{
        display: "flex", justifyContent: "space-between", alignItems: "center",
        background: "rgba(17,17,17,0.97)", padding: "20px 28px", borderBottom: `2px solid ${accent}`,
        position: "relative", zIndex: 10
      }}>
        <div style={{ fontWeight: "bold", fontSize: "1.6em", color: accent }} className="neon-flicker">
          🕷 Alchemist
        </div>
        <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
          <div className={`timer-display ${submitted ? "timer-stop" : ""}`} title="Time Taken">
            ⏱ {formatTime(timer)}
          </div>
          <button className="nav-btn-hover" onClick={goHome}>Home</button>
          <button className="nav-btn-hover" onClick={goReaction}>Reaction</button>
          <button className="current-btn">Quiz</button>
          <button className="nav-btn-hover" onClick={refreshQuiz}>🕷 Refresh</button>
        </div>
      </nav>

      {/* LEADERBOARD CARD */}
      <div className="leaderboard-card quiz-mystic-pop">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span className="neon-flicker" style={{ color: accent, fontWeight: "bold" }}>Leaderboard</span>
          <button onClick={refreshAll} style={{
            background: "transparent", color: accent, border: `2px solid ${accent}`,
            borderRadius: "50%", width: "36px", height: "36px", cursor: "pointer"
          }}>🕷</button>
        </div>
        <div style={{ marginTop: "10px", maxHeight: "220px", overflowY: "auto" }}>
          {leaderboard.length === 0 ? (
            <div className="typing-entry" style={{ color: "#bbb" }}>No scores yet</div>
          ) : leaderboard.map((entry, idx) => (
            <div key={idx} className="leaderboard-entry typing-entry" onClick={() => setReviewData(entry)}>
              <b style={{ color: accent }}>{entry.score}/{entry.total}</b> — {entry.timeTaken}
              <div style={{ fontSize: "0.8em", color: "#aaa" }}>{entry.time}</div>
            </div>
          ))}
        </div>
      </div>

      {/* REVIEW PANEL */}
      {reviewData && (
        <div className="review-overlay" onClick={() => setReviewData(null)}>
          <div className="hover-card review-card quiz-mystic-pop" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginTop: 0, color: accent }} className="neon-flicker">Review</h3>
            {reviewData.questions.map((q, i) => (
              <div key={i} style={{ marginBottom: "12px" }}>
                <div style={{ fontWeight: "bold" }}>{i + 1}. {q.question}</div>
                <div>Your Answer: <span style={{ color: reviewData.answers[i] === q.answer ? "#2e7d32" : "#c62828" }}>{reviewData.answers[i] || "—"}</span></div>
                {reviewData.answers[i] !== q.answer && (
                  <div>Correct Answer: <span style={{ color: "#2e7d32" }}>{q.answer}</span></div>
                )}
              </div>
            ))}
            <div style={{ marginTop: "10px", fontWeight: "bold", color: accent }}>Score: {reviewData.score}/{reviewData.total}</div>
          </div>
        </div>
      )}

      {/* QUIZ WITH ANIMATIONS */}
      <div className="quiz-mystic-pop" style={{ opacity: showBuffer ? 0 : 1 }}>
        <div style={{ display: "flex", justifyContent: "center", gap: "65px", marginTop: "48px", flexWrap: "wrap" }}>
          {/* QUESTION CARD */}
          <div key={fadeKey} className="hover-card question-transition">
            <h2 style={{ color: accent }}>Question {currentQuestion + 1}</h2>
            <div className="typing-question">{quizData[currentQuestion].question}</div>
            {quizData[currentQuestion].options.map((option) => (
              <button key={option} className="option-btn" style={optionStyle(option)} onClick={() => handleSelect(option)} disabled={submitted}>{option}</button>
            ))}
          </div>
          {/* NAV CARD */}
          <div>
            <div className="hover-card nav-card">
              <div className="nav-title">Questions</div>
              <div className="question-grid">
                {quizData.map((_, idx) => (
                  <button key={idx} className="question-number" style={{
                    border: userAnswers[idx] ? `3px solid ${accent}` : `2px solid ${accent}60`,
                    background: currentQuestion === idx ? accent : "#1d1d1d",
                    color: currentQuestion === idx ? "#161616" : accent
                  }} onClick={() => handleQuestionNav(idx)}>{idx + 1}</button>
                ))}
              </div>
              {/* ADD PREV / NEXT BUTTONS */}
              <div style={{ display: "flex", justifyContent: "space-between", marginTop: "12px" }}>
                <button className="nav-btn-hover" onClick={handlePrev} disabled={currentQuestion === 0}>← Prev</button>
                <button className="nav-btn-hover" onClick={handleNext} disabled={currentQuestion === quizData.length - 1}>Next →</button>
              </div>
            </div>
            {!submitted ? (
              <button className="submit-btn" onClick={handleSubmit}>Submit</button>
            ) : (
              <>
                <div className="score-display">Your Score: {score} / {quizData.length}</div>
                <button className="nav-btn-hover" onClick={handleShareScore}>Share Score</button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* BUFFER */}
      {showBuffer && <div style={{
        position: "fixed", left: 0, top: 0, width: "100vw", height: "100vh", background: "#000", zIndex: 9,
        display: "flex", justifyContent: "center", alignItems: "center"
      }}>
        <img src="qb.gif" alt="Loading..." style={{ width: "320px", height: "320px" }}/>
      </div>}

      {/* STYLES */}
      <style>{`
        .question-transition { animation: slideBlurIn 0.5s ease, mysticPopIn 0.6s cubic-bezier(.6,.1,.8,1.5); }
        @keyframes slideBlurIn { 0% { opacity:0; transform:translateY(10px); filter:blur(5px);} 100%{ opacity:1; transform:translateY(0); filter:blur(0);} }
        .typing-question { overflow: hidden; display: inline-block; white-space: pre-wrap; animation: typing 1.2s steps(30,end) forwards; }
        @keyframes typing { from { width:0 } to { width:100% } }
        .leaderboard-card{position:fixed;left:20px;top:100px;width:260px;background:#161616;border:3px solid ${accent}; border-radius:12px;padding:12px;box-shadow:0 0 22px ${accent}70;font-family:'Geo',sans-serif;z-index:100;}
        .leaderboard-entry{background:#222;padding:6px 8px;margin-bottom:6px;border-radius:6px;cursor:pointer;transition:all 0.2s;}
        .leaderboard-entry:hover{background:${accent};color:#000;}
        .typing-entry{animation:typing 0.9s steps(30,end) forwards;overflow:hidden;white-space:nowrap;}
        @keyframes typing{from{width:0}to{width:100%}}
        .review-overlay{position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.85);display:flex;justify-content:center;align-items:center;z-index:200;}
        .review-card{max-height:80vh;overflow-y:auto;width:440px;}
        .timer-display{font-weight:bold;color:${accent};padding:6px 12px;border:2px solid ${accent};border-radius:6px;text-shadow:0 0 7px ${accent};transition:box-shadow 0.2s;}
        .timer-display:hover{box-shadow:0 0 14px ${accent};}
        .timer-stop{animation:pulseEnd 0.8s ease 2;}
        @keyframes pulseEnd{0%,100%{box-shadow:0 0 7px ${accent};}50%{box-shadow:0 0 20px ${accent};}}
        .nav-btn-hover{padding:8px 14px;background:#222;color:${accent};border:2px solid ${accent};border-radius:6px;cursor:pointer;transition:transform 0.15s;}
        .nav-btn-hover:hover{background:${accent};color:#000;box-shadow:0 0 12px ${accent};transform:scale(1.05);}
        .current-btn{padding:10px 18px;background:${accent};color:#000;font-weight:bold;border:2px solid ${accent};border-radius:6px;}
        .hover-card{width:400px;background:#161616;border:3.2px solid ${accent};box-shadow:0 0 22px ${accent}70;border-radius:14px;padding:32px 28px 22px 28px;text-align:left;transition:transform 0.15s,box-shadow 0.2s;}
        .hover-card:hover{transform:scale(1.02);box-shadow:0 0 25px ${accent};}
        .nav-card{width:250px;padding:22px 18px 28px 18px;min-height:250px;}
        .nav-title{color:${accent};font-weight:bold;text-align:center;margin-bottom:11px;letter-spacing:2px;}
        .question-grid{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;}
        .question-number{width:38px;height:38px;border-radius:50%;font-weight:bold;font-family:'Geo',sans-serif;font-size:1.04em;cursor:pointer;}
        .question-number:hover{background:${accent} !important;color:#111 !important;transform:scale(1.1);}
        .option-btn:hover:not(:disabled){background:${accent} !important;color:#111 !important;transform:scale(1.03);}
        .submit-btn{font-size:1.2em;font-weight:bold;color:#161616;background:${accent};border:none;border-radius:8px;padding:14px 38px;box-shadow:0 0 16px #ffb34777;cursor:pointer;}
        .submit-btn:hover{background:#222 !important;color:${accent} !important;transform:scale(1.05);}
        .score-display{margin-top:10px;color:${accent};font-size:1.4em;font-weight:bold;text-shadow:0 0 7px ${accent};}
        .neon-flicker{animation:flicker 2s infinite alternate;}
        @keyframes flicker{0%,19%,22%,62%,64%,100%{opacity:1;text-shadow:0 0 7px ${accent},0 0 17px ${accent};}20%,21%,63%{opacity:0.6;text-shadow:none;}}
        @keyframes mysticPopIn{0%{opacity:0;transform:scale(0.65) rotate(-9deg);filter:blur(7px);}70%{opacity:1;transform:scale(1.10) rotate(5deg);filter:blur(0);}100%{transform:scale(1) rotate(0deg);opacity:1;}}
        .quiz-mystic-pop{will-change:opacity,transform;}
        
      `}</style>
    </div>
  );
};

export default QuizPage;
