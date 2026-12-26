import { ALL_TABLES } from './deck.js';
import { CHALLENGE_DURATION_MS } from './timer.js';
import {
  appendDigit,
  backspaceDigit,
  evaluateKeypadInput,
  submitKeypadInput
} from './keypad.js';
import { getAllTableMasteries, detectNewlyStarredTables } from './mastery.js';
import { createSession } from './session.js';
import {
  loadSettings,
  saveSettings,
  loadSoloSettings,
  saveSoloSettings,
  loadProgress,
  saveProgress,
  resetProgress
} from './storage.js';
import {
  unlockAudio,
  playCorrectSound,
  playWrongSound,
  playTimeoutSound,
  playVictorySound
} from './feedback.js';

const MILESTONE_CHEERS = [
  'Super ! 🌟',
  'Trop fort ! 🚀',
  'En feu ! 🔥',
  'Incroyable ! ⚡',
  'Génie des maths ! 🧠',
  'Champion ! 🏆'
];

function formatSecondsFr(ms, decimals = 1) {
  const sec = Math.max(0, ms) / 1000;
  return `${sec.toFixed(decimals).replace('.', ',')} s`;
}

function cloneStatsSnapshot(stats) {
  const out = {};
  if (!stats) return out;
  for (const [k, v] of Object.entries(stats)) {
    out[k] = { ...v };
  }
  return out;
}

function initApp() {
  const storage = window.localStorage;
  let settings = loadSettings(storage);
  let soloSettings = loadSoloSettings(storage);
  let progress = loadProgress(storage);
  let mode = 'training';
  let session = null;
  let rafId = null;
  let peekedCardId = null;
  let soloBuffer = '';
  let toastTimeout = null;
  let globalConfettiTimeout = null;
  let resetConfirmArmed = false;
  let lastRenderedCardKey = null;
  let pendingUpdateReload = false;
  let deferredInstallPrompt = null;
  const isIosDevice =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let activeInstallTab = isIosDevice ? 'ios' : 'android';

  // DOM Elements
  const el = {
    globalConfetti: document.getElementById('global-confetti'),
    modeTrainingBtn: document.getElementById('mode-training'),
    modeChallengeBtn: document.getElementById('mode-challenge'),
    styleAdultBtn: document.getElementById('style-adult'),
    styleSoloBtn: document.getElementById('style-solo'),
    toggleAnswerBtn: document.getElementById('btn-toggle-answer'),
    toggleAnswerIcon: document.getElementById('toggle-answer-icon'),
    toggleAnswerLabel: document.getElementById('toggle-answer-label'),
    openStatsBtn: document.getElementById('btn-open-stats'),
    openSettingsBtn: document.getElementById('btn-open-settings'),

    statusBar: document.getElementById('status-bar'),
    phaseBadge: document.getElementById('phase-badge'),
    streakBadge: document.getElementById('streak-badge'),
    weakBadge: document.getElementById('weak-badge'),
    pauseBtn: document.getElementById('btn-pause'),
    stopBtn: document.getElementById('btn-stop'),

    challengeBanner: document.getElementById('challenge-banner'),
    challengeTimeText: document.getElementById('challenge-time-text'),
    challengeBarFill: document.getElementById('challenge-bar-fill'),
    challengeCountText: document.getElementById('challenge-count-text'),
    stopChallengeBtn: document.getElementById('btn-stop-challenge'),

    toast: document.getElementById('feedback-toast'),

    // Views inside stage
    idleView: document.getElementById('view-idle'),
    idleMascot: document.getElementById('idle-mascot'),
    idleTitle: document.getElementById('idle-title'),
    idleDesc: document.getElementById('idle-desc'),
    idleStarsLabel: document.getElementById('idle-stars-label'),
    idleStarsBadges: document.getElementById('idle-stars-badges'),
    idleMeta: document.getElementById('idle-meta'),
    startBtn: document.getElementById('btn-start'),

    activeView: document.getElementById('view-active'),
    cardEl: document.getElementById('flashcard'),
    cardTimerFill: document.getElementById('card-timer-fill'),
    cardTimerLabel: document.getElementById('card-timer-label'),
    factorA: document.getElementById('factor-a'),
    factorB: document.getElementById('factor-b'),
    answerPill: document.getElementById('answer-pill'),
    soloInputBox: document.getElementById('solo-input-box'),
    soloInputValue: document.getElementById('solo-input-value'),

    feedbackOverlay: document.getElementById('feedback-overlay'),
    feedbackOverlayBadge: document.getElementById('feedback-overlay-badge'),
    feedbackOverlayTyped: document.getElementById('feedback-overlay-typed'),
    feedbackOverlayAnswer: document.getElementById('feedback-overlay-answer'),
    nextCardBtn: document.getElementById('btn-next-card'),
    stopOverlayBtn: document.getElementById('btn-stop-overlay'),

    pausedOverlay: document.getElementById('paused-overlay'),
    resumeBtn: document.getElementById('btn-resume'),
    stopPausedBtn: document.getElementById('btn-stop-paused'),

    wrongBtn: document.getElementById('btn-wrong'),
    correctBtn: document.getElementById('btn-correct'),
    actionButtons: document.getElementById('action-buttons'),
    soloKeypad: document.getElementById('solo-keypad'),

    resultView: document.getElementById('view-result'),
    resultEmoji: document.getElementById('result-emoji'),
    resultTitle: document.getElementById('result-title'),
    resultSubtitle: document.getElementById('result-subtitle'),
    resultCardHighlight: document.getElementById('result-card-highlight'),
    resultStatsRow: document.getElementById('result-stats-row'),
    replayBtn: document.getElementById('btn-replay'),
    backTrainingBtn: document.getElementById('btn-back-training'),
    confettiLayer: document.getElementById('confetti-layer'),

    // Modals
    settingsModal: document.getElementById('modal-settings'),
    closeSettingsBtn: document.getElementById('btn-close-settings'),
    toggleInstallBtn: document.getElementById('btn-toggle-install'),
    installGuide: document.getElementById('install-guide'),
    installAlreadyBadge: document.getElementById('install-already-badge'),
    installTabIos: document.getElementById('install-tab-ios'),
    installTabAndroid: document.getElementById('install-tab-android'),
    installStepsIos: document.getElementById('install-steps-ios'),
    installStepsAndroid: document.getElementById('install-steps-android'),
    nativeInstallBtn: document.getElementById('btn-native-install'),

    timeSlider: document.getElementById('setting-time-slider'),
    timeValueLabel: document.getElementById('setting-time-value'),
    timeMinusBtn: document.getElementById('btn-time-minus'),
    timePlusBtn: document.getElementById('btn-time-plus'),

    soloTimeSlider: document.getElementById('setting-solo-time-slider'),
    soloTimeValueLabel: document.getElementById('setting-solo-time-value'),
    soloTimeMinusBtn: document.getElementById('btn-solo-time-minus'),
    soloTimePlusBtn: document.getElementById('btn-solo-time-plus'),

    tablesGrid: document.getElementById('setting-tables-grid'),
    selectAllTablesBtn: document.getElementById('btn-tables-all'),
    soundToggle: document.getElementById('setting-sound-toggle'),
    settingsParentZone: document.getElementById('settings-parent-zone'),
    resetProgressBtn: document.getElementById('btn-reset-progress'),

    statsModal: document.getElementById('modal-stats'),
    closeStatsBtn: document.getElementById('btn-close-stats'),
    statsSummary: document.getElementById('stats-summary'),
    statsStarsGrid: document.getElementById('stats-stars-grid'),
    weakList: document.getElementById('stats-weak-list'),
    masteryMatrix: document.getElementById('mastery-matrix'),
    statsParentZone: document.getElementById('stats-parent-zone'),
    statsResetProgressBtn: document.getElementById('btn-stats-reset-progress')
  };

  function isSoloMode() {
    return soloSettings.playStyle === 'solo';
  }

  function activeTimeLimitMs() {
    return isSoloMode() ? soloSettings.soloTimeLimitMs : settings.timeLimitMs;
  }

  function persistProgressFromSnapshot(snap) {
    const prevStats = cloneStatsSnapshot(progress.statsById);
    progress.statsById = snap.statsById;
    if (snap.status === 'challenge_won') {
      progress.challengeWins = (progress.challengeWins || 0) + 1;
      progress.challengeBestDurationMs = CHALLENGE_DURATION_MS;
      if (snap.correctCount > (progress.challengeBestCount || 0)) {
        progress.challengeBestCount = snap.correctCount;
      }
    } else if (snap.status === 'challenge_failed') {
      if (snap.challengeElapsedMs > (progress.challengeBestDurationMs || 0)) {
        progress.challengeBestDurationMs = Math.round(snap.challengeElapsedMs);
      }
      if (snap.correctCount > (progress.challengeBestCount || 0)) {
        progress.challengeBestCount = snap.correctCount;
      }
    }
    progress = saveProgress(storage, progress);
    return detectNewlyStarredTables(prevStats, progress.statsById);
  }

  function buildNewSession() {
    if (pendingUpdateReload) {
      window.location.reload();
      return;
    }
    stopLoop();
    session = createSession({
      mode,
      tables: settings.enabledTables,
      timeLimitMs: activeTimeLimitMs(),
      challengeDurationMs: CHALLENGE_DURATION_MS,
      pauseOnWrong: isSoloMode() && mode === 'training',
      initialStats: progress.statsById
    });
    peekedCardId = null;
    soloBuffer = '';
    lastRenderedCardKey = null;
    clearConfetti();
    render(Date.now());
  }

  function showToast(text, variant = 'good', durationMs = 1200) {
    if (toastTimeout) clearTimeout(toastTimeout);
    el.toast.textContent = text;
    el.toast.className = `feedback-toast visible ${variant}`;
    toastTimeout = setTimeout(() => {
      el.toast.classList.remove('visible');
    }, durationMs);
  }

  function spawnConfettiInto(container, count = 42, oneShot = false) {
    container.innerHTML = '';
    const colors = ['#facc15', '#4ade80', '#38bdf8', '#f472b6', '#fb923c', '#a78bfa'];
    for (let i = 0; i < count; i++) {
      const piece = document.createElement('span');
      piece.className = `confetti-piece ${oneShot ? 'one-shot' : ''}`;
      piece.style.left = `${Math.random() * 100}%`;
      piece.style.backgroundColor = colors[i % colors.length];
      piece.style.animationDelay = `${(Math.random() * 0.55).toFixed(2)}s`;
      piece.style.animationDuration = `${(1.6 + Math.random() * 1.1).toFixed(2)}s`;
      piece.style.transform = `rotate(${Math.floor(Math.random() * 360)}deg)`;
      container.appendChild(piece);
    }
  }

  function launchConfetti() {
    spawnConfettiInto(el.confettiLayer, 42, false);
  }

  function launchStarBurstConfetti() {
    if (globalConfettiTimeout) clearTimeout(globalConfettiTimeout);
    spawnConfettiInto(el.globalConfetti, 28, true);
    globalConfettiTimeout = setTimeout(() => {
      el.globalConfetti.innerHTML = '';
    }, 2900);
  }

  function clearConfetti() {
    el.confettiLayer.innerHTML = '';
  }

  function updateAnswerToggleUi() {
    el.toggleAnswerBtn.hidden = isSoloMode();
    if (settings.showAnswer) {
      el.toggleAnswerIcon.textContent = '👁';
      el.toggleAnswerLabel.textContent = 'Parent';
      el.toggleAnswerBtn.setAttribute('aria-pressed', 'true');
      el.toggleAnswerBtn.title = 'Réponse visible (Mode Parent) — toucher pour passer en Mode Enfant';
    } else {
      el.toggleAnswerIcon.textContent = '🙈';
      el.toggleAnswerLabel.textContent = 'Enfant';
      el.toggleAnswerBtn.setAttribute('aria-pressed', 'false');
      el.toggleAnswerBtn.title = 'Réponse cachée (Mode Enfant) — toucher pour passer en Mode Parent';
    }
  }

  function stopLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function startLoop() {
    stopLoop();
    const frame = () => {
      const now = Date.now();
      const event = session.tick(now);
      if (event) {
        handleSessionEvent(event, now);
      }
      const snap = session.snapshot(now);
      updateTimersUi(snap);

      if (snap.status === 'active') {
        rafId = requestAnimationFrame(frame);
      } else {
        rafId = null;
      }
    };
    rafId = requestAnimationFrame(frame);
  }

  function handleSessionEvent(event, now) {
    const snap = session.snapshot(now);
    const newlyStarred = persistProgressFromSnapshot(snap);

    if (newlyStarred.length > 0 && event.outcome === 'correct') {
      playVictorySound(settings.soundEnabled);
      launchStarBurstConfetti();
      const label = newlyStarred.map((t) => `table de ${t}`).join(', ');
      showToast(`⭐ Bravo ! ${label} maîtrisée !`, 'star', 2400);
    } else if (event.outcome === 'correct') {
      playCorrectSound(settings.soundEnabled, snap.currentStreak);
      if (snap.currentStreak > 0 && snap.currentStreak % 5 === 0) {
        const cheer =
          MILESTONE_CHEERS[Math.min(MILESTONE_CHEERS.length - 1, Math.floor(snap.currentStreak / 5) - 1)];
        showToast(`${snap.currentStreak} de suite · ${cheer}`, 'milestone');
      } else {
        showToast(`✓ ${event.fact.a} × ${event.fact.b} = ${event.fact.answer}`, 'good');
      }
    } else if (event.outcome === 'wrong') {
      playWrongSound(settings.soundEnabled);
      if (snap.status !== 'wrong_pause') {
        showToast(`✗ ${event.fact.a} × ${event.fact.b} = ${event.fact.answer}`, 'bad');
      }
    } else if (event.outcome === 'timeout') {
      playTimeoutSound(settings.soundEnabled);
    } else if (event.outcome === 'challenge_failed') {
      if (event.failureReason === 'timeout') {
        playTimeoutSound(settings.soundEnabled);
      } else {
        playWrongSound(settings.soundEnabled);
      }
    } else if (event.outcome === 'challenge_won') {
      playVictorySound(settings.soundEnabled);
      launchConfetti();
    }

    peekedCardId = null;
    soloBuffer = '';
    render(now);
  }

  function handleStopSession() {
    if (!session) return;
    const summary = session.stop();
    if (!summary) return;
    stopLoop();
    peekedCardId = null;
    soloBuffer = '';
    if (pendingUpdateReload) {
      window.location.reload();
      return;
    }
    const answered = summary.correctCount + summary.wrongCount + summary.timeoutCount;
    if (answered > 0) {
      const fails = summary.wrongCount + summary.timeoutCount;
      showToast(`⏹ Arrêté · ${summary.correctCount} ✓ / ${fails} ✗`, 'neutral', 1800);
    } else {
      showToast('⏹ Session arrêtée', 'neutral', 1200);
    }
    buildNewSession();
  }

  function updateTimersUi(snap) {
    const pct = Math.max(0, Math.min(100, snap.cardProgress * 100));
    el.cardTimerFill.style.width = `${pct}%`;
    el.cardTimerLabel.textContent = formatSecondsFr(snap.cardRemainingMs, 1);

    el.cardTimerFill.classList.remove('warn', 'danger');
    if (snap.cardRemainingMs <= Math.min(600, snap.timeLimitMs * 0.3)) {
      el.cardTimerFill.classList.add('danger');
    } else if (snap.cardRemainingMs <= snap.timeLimitMs * 0.55) {
      el.cardTimerFill.classList.add('warn');
    }

    if (snap.mode === 'challenge') {
      const challengePct = Math.max(
        0,
        Math.min(100, (snap.challengeRemainingMs / snap.challengeDurationMs) * 100)
      );
      el.challengeBarFill.style.width = `${challengePct}%`;
      el.challengeTimeText.textContent = formatSecondsFr(snap.challengeRemainingMs, 1);
      el.challengeCountText.textContent = `${snap.correctCount} ✓`;
    }
  }

  function renderIdleStarsStrip() {
    const mastery = getAllTableMasteries(progress.statsById);
    el.idleStarsLabel.textContent = mastery.allStarred
      ? '👑 9 / 9 tables maîtrisées — Grand Champion !'
      : `⭐ ${mastery.totalStars} / 9 tables maîtrisées`;
    el.idleStarsBadges.innerHTML = mastery.tables
      .map(
        (t) =>
          `<div class="star-mini-badge ${t.starred ? 'starred' : ''}" title="Table de ${t.table} : ${t.mastered}/9"><span>${t.table}</span><span class="star-icon">${t.starred ? '⭐' : '·'}</span></div>`
      )
      .join('');
  }

  function renderSoloBuffer() {
    if (soloBuffer.length === 0) {
      el.soloInputValue.textContent = '?';
      el.soloInputValue.classList.add('placeholder');
    } else {
      el.soloInputValue.textContent = soloBuffer;
      el.soloInputValue.classList.remove('placeholder');
    }
  }

  function render(now = Date.now()) {
    const snap = session.snapshot(now);
    const solo = isSoloMode();

    // Mode tabs
    el.modeTrainingBtn.classList.toggle('active', mode === 'training');
    el.modeChallengeBtn.classList.toggle('active', mode === 'challenge');
    el.modeTrainingBtn.setAttribute('aria-selected', String(mode === 'training'));
    el.modeChallengeBtn.setAttribute('aria-selected', String(mode === 'challenge'));

    // Play style tabs
    el.styleAdultBtn.classList.toggle('active', !solo);
    el.styleSoloBtn.classList.toggle('active', solo);
    el.styleAdultBtn.setAttribute('aria-selected', String(!solo));
    el.styleSoloBtn.setAttribute('aria-selected', String(solo));

    updateAnswerToggleUi();

    // Hide all main views first
    el.idleView.hidden = true;
    el.activeView.hidden = true;
    el.resultView.hidden = true;
    el.statusBar.hidden = true;
    el.challengeBanner.hidden = true;

    if (snap.status === 'idle') {
      el.idleView.hidden = false;
      renderIdleStarsStrip();
      const limitLabel = formatSecondsFr(activeTimeLimitMs(), 1);
      const tablesSummary =
        settings.enabledTables.length === ALL_TABLES.length
          ? 'Tables 2 à 10 (81 cartes)'
          : `Tables : ${settings.enabledTables.join(', ')} (${snap.totalCardsInDeck} cartes)`;

      el.idleMascot.textContent = solo ? '🎮🦊' : '🦊✨';

      if (mode === 'training') {
        el.idleTitle.textContent = solo ? 'À toi de jouer, Jojo ! 🎮' : 'Prêt pour les tables ? 🚀';
        el.idleDesc.textContent = solo
          ? 'Tape la réponse sur le clavier avant la fin du chrono ! Débloque une étoile ⭐ sur chaque table.'
          : 'Réponds vite avant la fin du chrono ! Après le premier tour, les multiplications ratées reviennent plus souvent.';
        el.startBtn.textContent = 'C’est parti !';
        el.startBtn.className = 'btn-primary btn-3d';
      } else {
        el.idleTitle.textContent = 'Défi 1 minute ! 🏆';
        el.idleDesc.textContent = solo
          ? '60 secondes au clavier sans aucune faute ni dépassement de chrono !'
          : 'Tiens 60 secondes sans aucune erreur et sans dépasser le chrono. Une seule faute et c’est fini !';
        el.startBtn.textContent = 'Lancer le défi !';
        el.startBtn.className = 'btn-primary btn-challenge btn-3d';
      }

      const bestText =
        mode === 'challenge' && progress.challengeBestDurationMs > 0
          ? ` · Record : ${formatSecondsFr(progress.challengeBestDurationMs, 1)} (${progress.challengeWins || 0} 🏆)`
          : '';
      el.idleMeta.textContent = `${tablesSummary} · Chrono : ${limitLabel}${bestText}`;
      return;
    }

    if (snap.status === 'challenge_won' || snap.status === 'challenge_failed') {
      el.resultView.hidden = false;
      if (snap.status === 'challenge_won') {
        el.resultEmoji.textContent = '🏆';
        el.resultTitle.textContent = 'VICTOIRE ! Défi réussi !';
        el.resultSubtitle.textContent = '60 secondes sans la moindre erreur ! Quel champion !';
        el.resultCardHighlight.hidden = true;
      } else {
        el.resultEmoji.textContent = snap.failureReason === 'timeout' ? '⏰' : '💪';
        el.resultTitle.textContent =
          snap.failureReason === 'timeout' ? 'Temps écoulé !' : 'Oups, une petite erreur !';
        el.resultSubtitle.textContent = `Tu as tenu ${formatSecondsFr(snap.challengeElapsedMs, 1)} sur 60 s !`;
        if (snap.failedCard) {
          const typedSuffix =
            snap.lastResult && snap.lastResult.enteredValue !== undefined
              ? ` <span style="opacity:0.8;font-size:0.85em">(tapé ${snap.lastResult.enteredValue})</span>`
              : '';
          el.resultCardHighlight.hidden = false;
          el.resultCardHighlight.innerHTML = `<span class="highlight-label">La carte piège :</span> <strong>${snap.failedCard.a} × ${snap.failedCard.b} = ${snap.failedCard.answer}</strong>${typedSuffix}`;
        }
      }

      const avgLabel = snap.avgResponseMs > 0 ? formatSecondsFr(snap.avgResponseMs, 2) : '—';
      el.resultStatsRow.innerHTML = `
        <div class="mini-stat"><span class="mini-stat-val">${snap.correctCount}</span><span class="mini-stat-lbl">Bonnes réponses</span></div>
        <div class="mini-stat"><span class="mini-stat-val">${avgLabel}</span><span class="mini-stat-lbl">Temps moyen</span></div>
        <div class="mini-stat"><span class="mini-stat-val">${progress.challengeWins || 0} 🏆</span><span class="mini-stat-lbl">Défis gagnés</span></div>
      `;
      return;
    }

    // Active / paused / timeout_pause / wrong_pause
    el.activeView.hidden = false;
    el.activeView.classList.toggle('solo-layout', solo);

    if (mode === 'training') {
      el.statusBar.hidden = false;
      if (snap.phase === 'initial') {
        const currentNumber = snap.totalCardsInDeck - snap.initialRemaining;
        el.phaseBadge.textContent = `Tour initial · ${currentNumber}/${snap.totalCardsInDeck}`;
        el.phaseBadge.className = 'pill-badge phase-initial';
      } else {
        el.phaseBadge.textContent = '🎯 Révision ciblée';
        el.phaseBadge.className = 'pill-badge phase-adaptive';
      }
      el.streakBadge.textContent = `🔥 ${snap.currentStreak}`;
      el.weakBadge.textContent = `À revoir : ${snap.weakCount}`;
      el.weakBadge.hidden = snap.weakCount === 0;
      el.pauseBtn.hidden = false;
      el.pauseBtn.textContent = snap.status === 'paused' ? '▶' : '⏸';
      el.pauseBtn.setAttribute('aria-label', snap.status === 'paused' ? 'Reprendre' : 'Pause');
    } else {
      el.challengeBanner.hidden = false;
      el.pauseBtn.hidden = true;
    }

    if (snap.currentCard) {
      const cardKey = `${snap.currentCard.id}-${snap.correctCount}-${snap.wrongCount}-${snap.timeoutCount}`;
      if (cardKey !== lastRenderedCardKey) {
        lastRenderedCardKey = cardKey;
        el.cardEl.classList.remove('pop-in');
        void el.cardEl.offsetWidth;
        el.cardEl.classList.add('pop-in');
      }

      el.factorA.textContent = String(snap.currentCard.a);
      el.factorB.textContent = String(snap.currentCard.b);

      if (solo) {
        el.answerPill.hidden = true;
        el.soloInputBox.hidden = false;
        renderSoloBuffer();
      } else {
        el.answerPill.hidden = false;
        el.soloInputBox.hidden = true;
        const revealAnswer = settings.showAnswer || peekedCardId === snap.currentCard.id;
        if (revealAnswer) {
          el.answerPill.textContent = `= ${snap.currentCard.answer}`;
          el.answerPill.classList.remove('hidden-answer');
        } else {
          el.answerPill.textContent = '👁 Voir la réponse';
          el.answerPill.classList.add('hidden-answer');
        }
      }
    }

    const isTimeoutPause = snap.status === 'timeout_pause';
    const isWrongPause = snap.status === 'wrong_pause';
    const isFeedbackPause = isTimeoutPause || isWrongPause;
    const isPaused = snap.status === 'paused';
    const controlsBlocked = isFeedbackPause || isPaused;

    el.feedbackOverlay.hidden = !isFeedbackPause;
    el.pausedOverlay.hidden = !isPaused;

    el.actionButtons.hidden = solo;
    el.soloKeypad.hidden = !solo;
    el.actionButtons.classList.toggle('dimmed', controlsBlocked);
    el.soloKeypad.classList.toggle('dimmed', controlsBlocked);
    el.wrongBtn.disabled = controlsBlocked;
    el.correctBtn.disabled = controlsBlocked;

    if (isFeedbackPause && snap.currentCard) {
      el.feedbackOverlayBadge.textContent = isWrongPause ? '❌ Raté !' : '⏰ Temps écoulé !';
      if (isWrongPause && snap.lastResult && snap.lastResult.enteredValue !== undefined) {
        el.feedbackOverlayTyped.hidden = false;
        el.feedbackOverlayTyped.textContent = `Tu as tapé ${snap.lastResult.enteredValue}`;
      } else {
        el.feedbackOverlayTyped.hidden = true;
      }
      el.feedbackOverlayAnswer.textContent = `${snap.currentCard.a} × ${snap.currentCard.b} = ${snap.currentCard.answer}`;
    }

    updateTimersUi(snap);
  }

  // Solo Keypad Handlers
  function handleKeypadDigit(digit) {
    unlockAudio();
    const now = Date.now();
    const snap = session.snapshot(now);
    if (snap.status !== 'active' || !snap.currentCard) return;

    soloBuffer = appendDigit(soloBuffer, digit, snap.currentCard.answer);
    renderSoloBuffer();

    const evalRes = evaluateKeypadInput(soloBuffer, snap.currentCard.answer);
    if (evalRes.status === 'correct') {
      const event = session.recordCorrect(now);
      if (event) {
        handleSessionEvent(event, now);
        if (session.snapshot(now).status === 'active') startLoop();
      }
    } else if (evalRes.status === 'wrong') {
      const event = session.recordWrong(now, { enteredValue: evalRes.value });
      if (event) {
        handleSessionEvent(event, now);
        if (session.snapshot(now).status === 'active') startLoop();
      }
    }
  }

  function handleKeypadBackspace() {
    const snap = session.snapshot(Date.now());
    if (snap.status !== 'active') return;
    soloBuffer = backspaceDigit(soloBuffer);
    renderSoloBuffer();
  }

  function handleKeypadSubmit() {
    unlockAudio();
    const now = Date.now();
    const snap = session.snapshot(now);
    if (snap.status !== 'active' || !snap.currentCard) return;

    const res = submitKeypadInput(soloBuffer, snap.currentCard.answer);
    if (res.status === 'empty') return;
    if (res.status === 'correct') {
      const event = session.recordCorrect(now);
      if (event) {
        handleSessionEvent(event, now);
        if (session.snapshot(now).status === 'active') startLoop();
      }
    } else {
      const event = session.recordWrong(now, { enteredValue: res.value });
      if (event) {
        handleSessionEvent(event, now);
        if (session.snapshot(now).status === 'active') startLoop();
      }
    }
  }

  // Settings Modal Rendering
  function renderInstallGuide() {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    el.installAlreadyBadge.hidden = !isStandalone;
    el.installTabIos.classList.toggle('active', activeInstallTab === 'ios');
    el.installTabAndroid.classList.toggle('active', activeInstallTab === 'android');
    el.installTabIos.setAttribute('aria-selected', String(activeInstallTab === 'ios'));
    el.installTabAndroid.setAttribute('aria-selected', String(activeInstallTab === 'android'));
    el.installStepsIos.hidden = activeInstallTab !== 'ios';
    el.installStepsAndroid.hidden = activeInstallTab !== 'android';
    el.nativeInstallBtn.hidden = !deferredInstallPrompt;
  }

  function renderSettingsModal() {
    renderInstallGuide();
    el.timeSlider.value = String(settings.timeLimitMs);
    el.timeValueLabel.textContent = formatSecondsFr(settings.timeLimitMs, 1);
    el.soloTimeSlider.value = String(soloSettings.soloTimeLimitMs);
    el.soloTimeValueLabel.textContent = formatSecondsFr(soloSettings.soloTimeLimitMs, 1);
    el.soundToggle.checked = settings.soundEnabled;

    const masteryByTable = new Map(
      getAllTableMasteries(progress.statsById).tables.map((t) => [t.table, t])
    );

    el.tablesGrid.innerHTML = '';
    for (const t of ALL_TABLES) {
      const checked = settings.enabledTables.includes(t);
      const starred = masteryByTable.get(t)?.starred;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `table-chip ${checked ? 'selected' : ''} ${starred ? 'starred-chip' : ''}`;
      btn.textContent = starred ? `×${t} ⭐` : `×${t}`;
      btn.setAttribute('aria-pressed', String(checked));
      btn.addEventListener('click', () => {
        const next = new Set(settings.enabledTables);
        if (next.has(t)) {
          if (next.size <= 1) {
            showToast('Garde au moins une table !', 'bad');
            return;
          }
          next.delete(t);
        } else {
          next.add(t);
        }
        settings = saveSettings(storage, {
          ...settings,
          enabledTables: Array.from(next).sort((a, b) => a - b)
        });
        renderSettingsModal();
        buildNewSession();
      });
      el.tablesGrid.appendChild(btn);
    }

    disarmResetButtons();
    el.settingsParentZone.open = false;
  }

  function disarmResetButtons() {
    resetConfirmArmed = false;
    for (const btn of [el.resetProgressBtn, el.statsResetProgressBtn]) {
      btn.textContent = '🗑 Réinitialiser les statistiques';
      btn.classList.remove('armed');
    }
  }

  function handleResetClick(btn) {
    if (!resetConfirmArmed) {
      resetConfirmArmed = true;
      btn.textContent = '⚠️ Toucher encore pour confirmer';
      btn.classList.add('armed');
      return;
    }
    resetProgress(storage);
    progress = loadProgress(storage);
    disarmResetButtons();
    el.settingsParentZone.open = false;
    el.statsParentZone.open = false;
    renderStatsModal();
    renderSettingsModal();
    buildNewSession();
    showToast('Statistiques réinitialisées !', 'good');
  }

  // Stats / Mastery Matrix Modal Rendering
  function renderStatsModal() {
    const stats = progress.statsById || {};
    let totalAttempts = 0;
    let totalCorrect = 0;
    const weakEntries = [];

    for (const a of ALL_TABLES) {
      for (const b of ALL_TABLES) {
        const id = `${a}x${b}`;
        const s = stats[id];
        if (s && s.attempts > 0) {
          totalAttempts += s.attempts;
          totalCorrect += s.correct || 0;
          if ((s.failScore || 0) > 0) {
            weakEntries.push({
              a,
              b,
              answer: a * b,
              failScore: s.failScore,
              wrong: (s.wrong || 0) + (s.timeout || 0)
            });
          }
        }
      }
    }

    const mastery = getAllTableMasteries(stats);
    const accuracy = totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : 0;
    el.statsSummary.innerHTML = `
      <div class="mini-stat"><span class="mini-stat-val">${mastery.totalStars}/9 ⭐</span><span class="mini-stat-lbl">Tables maîtrisées</span></div>
      <div class="mini-stat"><span class="mini-stat-val">${accuracy}%</span><span class="mini-stat-lbl">Réussite (${totalAttempts})</span></div>
      <div class="mini-stat"><span class="mini-stat-val">${progress.challengeWins || 0} 🏆</span><span class="mini-stat-lbl">Défis 1 min</span></div>
    `;

    el.statsStarsGrid.innerHTML = mastery.tables
      .map(
        (t) => `
          <div class="star-table-card ${t.starred ? 'starred' : ''}">
            <span>Table ×${t.table}</span>
            <span class="star-table-prog">${t.starred ? '⭐' : `${t.mastered}/9`}</span>
          </div>`
      )
      .join('');

    weakEntries.sort((x, y) => y.failScore - x.failScore || y.wrong - x.wrong);
    if (weakEntries.length === 0) {
      el.weakList.innerHTML = '<p class="muted-note">Aucune carte difficile pour le moment — super ! 🌟</p>';
    } else {
      el.weakList.innerHTML = weakEntries
        .slice(0, 12)
        .map(
          (item) =>
            `<span class="weak-chip ${item.failScore >= 4 ? 'hot' : ''}">${item.a} × ${item.b} = <strong>${item.answer}</strong></span>`
        )
        .join('');
    }

    let html = '<div class="matrix-cell matrix-head">×</div>';
    for (const b of ALL_TABLES) {
      html += `<div class="matrix-cell matrix-head">${b}</div>`;
    }
    for (const a of ALL_TABLES) {
      html += `<div class="matrix-cell matrix-head">${a}</div>`;
      for (const b of ALL_TABLES) {
        const id = `${a}x${b}`;
        const s = stats[id];
        let cls = 'unseen';
        let title = `${a} × ${b} = ${a * b} (pas encore vu)`;
        if (s && s.attempts > 0) {
          if ((s.failScore || 0) >= 3) {
            cls = 'hard';
            title = `${a} × ${b} = ${a * b} (à travailler)`;
          } else if ((s.failScore || 0) > 0) {
            cls = 'review';
            title = `${a} × ${b} = ${a * b} (en révision)`;
          } else {
            cls = 'mastered';
            title = `${a} × ${b} = ${a * b} (maîtrisé !)`;
          }
        }
        html += `<div class="matrix-cell ${cls}" title="${title}">${a * b}</div>`;
      }
    }
    el.masteryMatrix.innerHTML = html;
    disarmResetButtons();
    el.statsParentZone.open = false;
  }

  function openModal(modalEl, renderFn) {
    const snap = session.snapshot(Date.now());
    if (snap.status === 'active' && mode === 'training') {
      session.pause(Date.now());
      stopLoop();
      render(Date.now());
    }
    renderFn();
    modalEl.hidden = false;
  }

  function closeModal(modalEl) {
    modalEl.hidden = true;
  }

  // Event Listeners
  el.modeTrainingBtn.addEventListener('click', () => {
    if (mode === 'training') return;
    mode = 'training';
    buildNewSession();
  });

  el.modeChallengeBtn.addEventListener('click', () => {
    if (mode === 'challenge') return;
    mode = 'challenge';
    buildNewSession();
  });

  el.styleAdultBtn.addEventListener('click', () => {
    if (!isSoloMode()) return;
    soloSettings = saveSoloSettings(storage, { ...soloSettings, playStyle: 'adult' });
    buildNewSession();
  });

  el.styleSoloBtn.addEventListener('click', () => {
    if (isSoloMode()) return;
    soloSettings = saveSoloSettings(storage, { ...soloSettings, playStyle: 'solo' });
    buildNewSession();
  });

  el.toggleAnswerBtn.addEventListener('click', () => {
    settings = saveSettings(storage, { ...settings, showAnswer: !settings.showAnswer });
    peekedCardId = null;
    render(Date.now());
  });

  el.answerPill.addEventListener('click', () => {
    const snap = session.snapshot(Date.now());
    if (!settings.showAnswer && snap.currentCard) {
      peekedCardId = snap.currentCard.id;
      render(Date.now());
    }
  });

  // Unlock Web Audio on first user interaction (required on iOS Safari)
  const handleFirstGestureUnlock = () => {
    unlockAudio();
  };
  document.addEventListener('pointerdown', handleFirstGestureUnlock, { passive: true });
  document.addEventListener('touchstart', handleFirstGestureUnlock, { passive: true });

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    renderInstallGuide();
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    renderInstallGuide();
  });

  el.toggleInstallBtn.addEventListener('click', () => {
    const willOpen = el.installGuide.hidden;
    el.installGuide.hidden = !willOpen;
    el.toggleInstallBtn.setAttribute('aria-expanded', String(willOpen));
    if (willOpen) renderInstallGuide();
  });

  el.installTabIos.addEventListener('click', () => {
    activeInstallTab = 'ios';
    renderInstallGuide();
  });

  el.installTabAndroid.addEventListener('click', () => {
    activeInstallTab = 'android';
    renderInstallGuide();
  });

  el.nativeInstallBtn.addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice.catch(() => {});
    deferredInstallPrompt = null;
    renderInstallGuide();
  });

  el.startBtn.addEventListener('click', () => {
    if (pendingUpdateReload) {
      window.location.reload();
      return;
    }
    unlockAudio();
    soloBuffer = '';
    const now = Date.now();
    session.start(now);
    render(now);
    startLoop();
  });

  el.correctBtn.addEventListener('click', () => {
    const now = Date.now();
    const event = session.recordCorrect(now);
    if (event) {
      handleSessionEvent(event, now);
      if (session.snapshot(now).status === 'active') {
        startLoop();
      }
    }
  });

  el.wrongBtn.addEventListener('click', () => {
    const now = Date.now();
    const event = session.recordWrong(now);
    if (event) {
      handleSessionEvent(event, now);
      if (session.snapshot(now).status === 'active') {
        startLoop();
      }
    }
  });

  // Solo Keypad click delegation
  el.soloKeypad.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    if (btn.dataset.digit !== undefined) {
      handleKeypadDigit(btn.dataset.digit);
    } else if (btn.dataset.action === 'backspace') {
      handleKeypadBackspace();
    } else if (btn.dataset.action === 'submit') {
      handleKeypadSubmit();
    }
  });

  el.nextCardBtn.addEventListener('click', () => {
    const now = Date.now();
    if (session.nextCard(now)) {
      peekedCardId = null;
      soloBuffer = '';
      render(now);
      startLoop();
    }
  });

  el.pauseBtn.addEventListener('click', () => {
    const now = Date.now();
    const snap = session.snapshot(now);
    if (snap.status === 'active') {
      session.pause(now);
      stopLoop();
      render(now);
    } else if (snap.status === 'paused') {
      session.resume(now);
      render(now);
      startLoop();
    }
  });

  el.resumeBtn.addEventListener('click', () => {
    const now = Date.now();
    if (session.resume(now)) {
      render(now);
      startLoop();
    }
  });

  el.stopBtn.addEventListener('click', handleStopSession);
  el.stopChallengeBtn.addEventListener('click', handleStopSession);
  el.stopOverlayBtn.addEventListener('click', handleStopSession);
  el.stopPausedBtn.addEventListener('click', handleStopSession);

  el.replayBtn.addEventListener('click', () => {
    if (pendingUpdateReload) {
      window.location.reload();
      return;
    }
    clearConfetti();
    soloBuffer = '';
    const now = Date.now();
    session.start(now);
    render(now);
    startLoop();
  });

  el.backTrainingBtn.addEventListener('click', () => {
    mode = 'training';
    buildNewSession();
  });

  // Settings controls
  el.openSettingsBtn.addEventListener('click', () => openModal(el.settingsModal, renderSettingsModal));
  el.closeSettingsBtn.addEventListener('click', () => closeModal(el.settingsModal));
  el.settingsModal.addEventListener('click', (e) => {
    if (e.target === el.settingsModal) closeModal(el.settingsModal);
  });

  function updateTimeLimit(ms) {
    settings = saveSettings(storage, { ...settings, timeLimitMs: ms });
    el.timeSlider.value = String(settings.timeLimitMs);
    el.timeValueLabel.textContent = formatSecondsFr(settings.timeLimitMs, 1);
    buildNewSession();
  }

  function updateSoloTimeLimit(ms) {
    soloSettings = saveSoloSettings(storage, { ...soloSettings, soloTimeLimitMs: ms });
    el.soloTimeSlider.value = String(soloSettings.soloTimeLimitMs);
    el.soloTimeValueLabel.textContent = formatSecondsFr(soloSettings.soloTimeLimitMs, 1);
    buildNewSession();
  }

  el.timeSlider.addEventListener('input', () => updateTimeLimit(Number(el.timeSlider.value)));
  el.timeMinusBtn.addEventListener('click', () => updateTimeLimit(settings.timeLimitMs - 500));
  el.timePlusBtn.addEventListener('click', () => updateTimeLimit(settings.timeLimitMs + 500));

  el.soloTimeSlider.addEventListener('input', () => updateSoloTimeLimit(Number(el.soloTimeSlider.value)));
  el.soloTimeMinusBtn.addEventListener('click', () => updateSoloTimeLimit(soloSettings.soloTimeLimitMs - 500));
  el.soloTimePlusBtn.addEventListener('click', () => updateSoloTimeLimit(soloSettings.soloTimeLimitMs + 500));

  el.selectAllTablesBtn.addEventListener('click', () => {
    settings = saveSettings(storage, { ...settings, enabledTables: [...ALL_TABLES] });
    renderSettingsModal();
    buildNewSession();
  });

  el.soundToggle.addEventListener('change', () => {
    settings = saveSettings(storage, { ...settings, soundEnabled: el.soundToggle.checked });
  });

  el.resetProgressBtn.addEventListener('click', () => handleResetClick(el.resetProgressBtn));
  el.statsResetProgressBtn.addEventListener('click', () => handleResetClick(el.statsResetProgressBtn));

  // Stats modal
  el.openStatsBtn.addEventListener('click', () => openModal(el.statsModal, renderStatsModal));
  el.closeStatsBtn.addEventListener('click', () => closeModal(el.statsModal));
  el.statsModal.addEventListener('click', (e) => {
    if (e.target === el.statsModal) closeModal(el.statsModal);
  });

  // Keyboard shortcuts for desktop convenience
  document.addEventListener('keydown', (e) => {
    if (!el.settingsModal.hidden || !el.statsModal.hidden) {
      if (e.key === 'Escape') {
        closeModal(el.settingsModal);
        closeModal(el.statsModal);
      }
      return;
    }

    const now = Date.now();
    const snap = session.snapshot(now);

    if (snap.status === 'idle' && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      el.startBtn.click();
    } else if (
      (snap.status === 'timeout_pause' || snap.status === 'wrong_pause') &&
      (e.key === 'Enter' || e.key === ' ')
    ) {
      e.preventDefault();
      el.nextCardBtn.click();
    } else if (snap.status === 'paused' && (e.key === ' ' || e.key === 'p' || e.key === 'P')) {
      e.preventDefault();
      el.resumeBtn.click();
    } else if (snap.status === 'active') {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleStopSession();
        return;
      }
      if (isSoloMode()) {
        if (/^[0-9]$/.test(e.key)) {
          e.preventDefault();
          handleKeypadDigit(e.key);
        } else if (e.key === 'Backspace') {
          e.preventDefault();
          handleKeypadBackspace();
        } else if (e.key === 'Enter') {
          e.preventDefault();
          handleKeypadSubmit();
        } else if ((e.key === 'p' || e.key === 'P') && mode === 'training') {
          e.preventDefault();
          el.pauseBtn.click();
        }
      } else {
        if (e.key === 'ArrowRight' || e.key === 'g' || e.key === 'G' || e.key === ' ') {
          e.preventDefault();
          el.correctBtn.click();
        } else if (e.key === 'ArrowLeft' || e.key === 'r' || e.key === 'R') {
          e.preventDefault();
          el.wrongBtn.click();
        } else if ((e.key === 'p' || e.key === 'P') && mode === 'training') {
          e.preventDefault();
          el.pauseBtn.click();
        }
      }
    }
  });

  function renderBuildFooter() {
    const footer = document.getElementById('build-footer');
    if (!footer) return;
    const iso = footer.dataset.buildTs || '';
    if (!iso || iso.includes('__BUILD_')) {
      footer.textContent = 'dev build';
      return;
    }
    const dt = new Date(iso);
    if (!Number.isNaN(dt.getTime())) {
      footer.textContent = `Version du ${dt.toLocaleString('fr-FR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      })}`;
    }
  }

  function registerOfflinePwa() {
    if (navigator.storage?.persist) {
      navigator.storage.persist().catch(() => {});
    }
    if (!('serviceWorker' in navigator)) return;

    if (location.protocol !== 'https:' && location.hostname !== 'localhost') return;

    const hadController = Boolean(navigator.serviceWorker.controller);
    let refreshing = false;

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || refreshing) return;
      const snap = session ? session.snapshot(Date.now()) : null;
      if (snap && snap.status === 'active') {
        pendingUpdateReload = true;
        showToast('Mise à jour prête ! 🔄', 'good');
        return;
      }
      refreshing = true;
      window.location.reload();
    });

    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('./sw.js', { scope: './', updateViaCache: 'none' })
        .then((reg) => {
          const checkUpdate = () => reg.update().catch(() => {});
          document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') {
              checkUpdate();
            }
          });
          window.addEventListener('online', checkUpdate);
        })
        .catch(() => {});
    });
  }

  renderBuildFooter();
  registerOfflinePwa();
  buildNewSession();
}

if (typeof document !== 'undefined') {
  initApp();
}
