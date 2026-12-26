import { ALL_TABLES } from './deck.js';
import { CHALLENGE_DURATION_MS } from './timer.js';
import { createSession } from './session.js';
import {
  loadSettings,
  saveSettings,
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

function initApp() {
  const storage = window.localStorage;
  let settings = loadSettings(storage);
  let progress = loadProgress(storage);
  let mode = 'training';
  let session = null;
  let rafId = null;
  let peekedCardId = null;
  let toastTimeout = null;
  let resetConfirmArmed = false;
  let lastRenderedCardKey = null;
  let pendingUpdateReload = false;
  let deferredInstallPrompt = null;
  const isIosDevice = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let activeInstallTab = isIosDevice ? 'ios' : 'android';

  // DOM Elements
  const el = {
    modeTrainingBtn: document.getElementById('mode-training'),
    modeChallengeBtn: document.getElementById('mode-challenge'),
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

    challengeBanner: document.getElementById('challenge-banner'),
    challengeTimeText: document.getElementById('challenge-time-text'),
    challengeBarFill: document.getElementById('challenge-bar-fill'),
    challengeCountText: document.getElementById('challenge-count-text'),

    toast: document.getElementById('feedback-toast'),

    // Views inside stage
    idleView: document.getElementById('view-idle'),
    idleTitle: document.getElementById('idle-title'),
    idleDesc: document.getElementById('idle-desc'),
    idleMeta: document.getElementById('idle-meta'),
    startBtn: document.getElementById('btn-start'),

    activeView: document.getElementById('view-active'),
    cardEl: document.getElementById('flashcard'),
    cardTimerFill: document.getElementById('card-timer-fill'),
    cardTimerLabel: document.getElementById('card-timer-label'),
    factorA: document.getElementById('factor-a'),
    factorB: document.getElementById('factor-b'),
    answerPill: document.getElementById('answer-pill'),
    timeoutOverlay: document.getElementById('timeout-overlay'),
    timeoutAnswerText: document.getElementById('timeout-answer-text'),
    nextCardBtn: document.getElementById('btn-next-card'),
    pausedOverlay: document.getElementById('paused-overlay'),
    resumeBtn: document.getElementById('btn-resume'),
    wrongBtn: document.getElementById('btn-wrong'),
    correctBtn: document.getElementById('btn-correct'),
    actionButtons: document.getElementById('action-buttons'),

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
    tablesGrid: document.getElementById('setting-tables-grid'),
    selectAllTablesBtn: document.getElementById('btn-tables-all'),
    soundToggle: document.getElementById('setting-sound-toggle'),
    settingsParentZone: document.getElementById('settings-parent-zone'),
    resetProgressBtn: document.getElementById('btn-reset-progress'),

    statsModal: document.getElementById('modal-stats'),
    closeStatsBtn: document.getElementById('btn-close-stats'),
    statsSummary: document.getElementById('stats-summary'),
    weakList: document.getElementById('stats-weak-list'),
    masteryMatrix: document.getElementById('mastery-matrix'),
    statsParentZone: document.getElementById('stats-parent-zone'),
    statsResetProgressBtn: document.getElementById('btn-stats-reset-progress')
  };

  function persistProgressFromSnapshot(snap) {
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
      timeLimitMs: settings.timeLimitMs,
      challengeDurationMs: CHALLENGE_DURATION_MS,
      initialStats: progress.statsById
    });
    peekedCardId = null;
    lastRenderedCardKey = null;
    clearConfetti();
    render(Date.now());
  }

  function showToast(text, variant = 'good') {
    if (toastTimeout) clearTimeout(toastTimeout);
    el.toast.textContent = text;
    el.toast.className = `feedback-toast visible ${variant}`;
    toastTimeout = setTimeout(() => {
      el.toast.classList.remove('visible');
    }, 1150);
  }

  function launchConfetti() {
    clearConfetti();
    const colors = ['#facc15', '#4ade80', '#38bdf8', '#f472b6', '#fb923c', '#a78bfa'];
    for (let i = 0; i < 42; i++) {
      const piece = document.createElement('span');
      piece.className = 'confetti-piece';
      piece.style.left = `${Math.random() * 100}%`;
      piece.style.backgroundColor = colors[i % colors.length];
      piece.style.animationDelay = `${(Math.random() * 0.7).toFixed(2)}s`;
      piece.style.animationDuration = `${(1.8 + Math.random() * 1.4).toFixed(2)}s`;
      piece.style.transform = `rotate(${Math.floor(Math.random() * 360)}deg)`;
      el.confettiLayer.appendChild(piece);
    }
  }

  function clearConfetti() {
    el.confettiLayer.innerHTML = '';
  }

  function updateAnswerToggleUi() {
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
    persistProgressFromSnapshot(snap);

    if (event.outcome === 'correct') {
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
      showToast(`✗ ${event.fact.a} × ${event.fact.b} = ${event.fact.answer}`, 'bad');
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
    render(now);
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

  function render(now = Date.now()) {
    const snap = session.snapshot(now);

    // Mode tabs
    el.modeTrainingBtn.classList.toggle('active', mode === 'training');
    el.modeChallengeBtn.classList.toggle('active', mode === 'challenge');
    el.modeTrainingBtn.setAttribute('aria-selected', String(mode === 'training'));
    el.modeChallengeBtn.setAttribute('aria-selected', String(mode === 'challenge'));

    updateAnswerToggleUi();

    // Hide all main views first
    el.idleView.hidden = true;
    el.activeView.hidden = true;
    el.resultView.hidden = true;
    el.statusBar.hidden = true;
    el.challengeBanner.hidden = true;

    if (snap.status === 'idle') {
      el.idleView.hidden = false;
      const limitLabel = formatSecondsFr(settings.timeLimitMs, 1);
      const tablesSummary =
        settings.enabledTables.length === ALL_TABLES.length
          ? 'Tables de 2 à 10 (81 cartes)'
          : `Tables : ${settings.enabledTables.join(', ')} (${snap.totalCardsInDeck} cartes)`;

      if (mode === 'training') {
        el.idleTitle.textContent = 'Prêt pour les tables ? 🚀';
        el.idleDesc.textContent =
          'Réponds vite avant la fin du chrono ! Après le premier tour, les multiplications ratées reviennent plus souvent.';
        el.startBtn.textContent = 'C’est parti !';
        el.startBtn.className = 'btn-primary btn-3d';
      } else {
        el.idleTitle.textContent = 'Défi 1 minute ! 🏆';
        el.idleDesc.textContent =
          'Tiens 60 secondes sans aucune erreur et sans dépasser le chrono. Une seule faute et c’est fini !';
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
          el.resultCardHighlight.hidden = false;
          el.resultCardHighlight.innerHTML = `<span class="highlight-label">La carte piège :</span> <strong>${snap.failedCard.a} × ${snap.failedCard.b} = ${snap.failedCard.answer}</strong>`;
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

    // Active / paused / timeout_pause
    el.activeView.hidden = false;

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
        // Force reflow for crisp bounce animation
        void el.cardEl.offsetWidth;
        el.cardEl.classList.add('pop-in');
      }

      el.factorA.textContent = String(snap.currentCard.a);
      el.factorB.textContent = String(snap.currentCard.b);

      const revealAnswer = settings.showAnswer || peekedCardId === snap.currentCard.id;
      if (revealAnswer) {
        el.answerPill.textContent = `= ${snap.currentCard.answer}`;
        el.answerPill.classList.remove('hidden-answer');
      } else {
        el.answerPill.textContent = '👁 Voir la réponse';
        el.answerPill.classList.add('hidden-answer');
      }
    }

    const isTimeoutPause = snap.status === 'timeout_pause';
    const isPaused = snap.status === 'paused';

    el.timeoutOverlay.hidden = !isTimeoutPause;
    el.pausedOverlay.hidden = !isPaused;
    el.actionButtons.classList.toggle('dimmed', isTimeoutPause || isPaused);
    el.wrongBtn.disabled = isTimeoutPause || isPaused;
    el.correctBtn.disabled = isTimeoutPause || isPaused;

    if (isTimeoutPause && snap.currentCard) {
      el.timeoutAnswerText.textContent = `${snap.currentCard.a} × ${snap.currentCard.b} = ${snap.currentCard.answer}`;
    }

    updateTimersUi(snap);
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
    el.soundToggle.checked = settings.soundEnabled;

    el.tablesGrid.innerHTML = '';
    for (const t of ALL_TABLES) {
      const checked = settings.enabledTables.includes(t);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `table-chip ${checked ? 'selected' : ''}`;
      btn.textContent = `×${t}`;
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
            weakEntries.push({ a, b, answer: a * b, failScore: s.failScore, wrong: (s.wrong || 0) + (s.timeout || 0) });
          }
        }
      }
    }

    const accuracy = totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : 0;
    el.statsSummary.innerHTML = `
      <div class="mini-stat"><span class="mini-stat-val">${totalAttempts}</span><span class="mini-stat-lbl">Cartes jouées</span></div>
      <div class="mini-stat"><span class="mini-stat-val">${accuracy}%</span><span class="mini-stat-lbl">Réussite</span></div>
      <div class="mini-stat"><span class="mini-stat-val">${progress.challengeWins || 0} 🏆</span><span class="mini-stat-lbl">Défis 1 min</span></div>
    `;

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

    // Build 9x9 mastery matrix (headers + rows for 2..10)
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

  el.nextCardBtn.addEventListener('click', () => {
    const now = Date.now();
    if (session.nextCard(now)) {
      peekedCardId = null;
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

  el.replayBtn.addEventListener('click', () => {
    if (pendingUpdateReload) {
      window.location.reload();
      return;
    }
    clearConfetti();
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

  el.timeSlider.addEventListener('input', () => {
    updateTimeLimit(Number(el.timeSlider.value));
  });
  el.timeMinusBtn.addEventListener('click', () => updateTimeLimit(settings.timeLimitMs - 500));
  el.timePlusBtn.addEventListener('click', () => updateTimeLimit(settings.timeLimitMs + 500));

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
    } else if (snap.status === 'timeout_pause' && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      el.nextCardBtn.click();
    } else if (snap.status === 'paused' && (e.key === ' ' || e.key === 'p' || e.key === 'P')) {
      e.preventDefault();
      el.resumeBtn.click();
    } else if (snap.status === 'active') {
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
