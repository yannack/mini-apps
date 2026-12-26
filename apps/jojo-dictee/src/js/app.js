import { ALL_LIST_IDS, WORD_LISTS, highlightSpellingTraps } from './words.js';
import {
  createSession,
  getAllListMasteries,
  detectNewlyStarredLists
} from './session.js';
import {
  loadSettings,
  saveSettings,
  loadProgress,
  saveProgress,
  resetProgress
} from './storage.js';
import { initSpeech, isSpeechSupported, speakDictation, stopSpeech } from './speech.js';
import {
  unlockAudio,
  playCorrectSound,
  playWrongSound,
  playVictorySound
} from './feedback.js';

const MILESTONE_CHEERS = [
  'Super ! 🌟',
  'Bravo ! 🦉',
  'Zéro faute ! ✨',
  'Incroyable ! 🚀',
  'Champion d’orthographe ! 🏆'
];

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function renderTrappedWordHtml(word) {
  return highlightSpellingTraps(word)
    .map((seg) => (seg.trap ? `<mark class="trap">${escapeHtml(seg.text)}</mark>` : escapeHtml(seg.text)))
    .join('');
}

function renderMaskedSentenceHtml(entry) {
  if (!entry || !entry.sentence) return '';
  const escapedTarget = entry.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(escapedTarget, 'i');
  const safeSentence = escapeHtml(entry.sentence);
  const safeTarget = escapeHtml(entry.word).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return safeSentence.replace(new RegExp(safeTarget, 'i'), '<span class="sentence-blank">_____</span>');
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
  let progress = loadProgress(storage);
  let mode = 'flashcard';
  let session = null;
  let toastTimeout = null;
  let globalConfettiTimeout = null;
  let resetConfirmArmed = false;
  let lastSpokenKey = null;
  let pendingUpdateReload = false;
  let deferredInstallPrompt = null;
  const isIosDevice =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let activeInstallTab = isIosDevice ? 'ios' : 'android';

  initSpeech();

  const el = {
    globalConfetti: document.getElementById('global-confetti'),
    modeFlashcardBtn: document.getElementById('mode-flashcard'),
    modeBatchBtn: document.getElementById('mode-batch'),
    toggleWordBtn: document.getElementById('btn-toggle-word'),
    toggleWordIcon: document.getElementById('toggle-word-icon'),
    toggleWordLabel: document.getElementById('toggle-word-label'),
    openStatsBtn: document.getElementById('btn-open-stats'),
    openSettingsBtn: document.getElementById('btn-open-settings'),

    statusBar: document.getElementById('status-bar'),
    phaseBadge: document.getElementById('phase-badge'),
    streakBadge: document.getElementById('streak-badge'),
    weakBadge: document.getElementById('weak-badge'),
    stopBtn: document.getElementById('btn-stop'),

    toast: document.getElementById('feedback-toast'),

    // Idle
    idleView: document.getElementById('view-idle'),
    idleTitle: document.getElementById('idle-title'),
    idleDesc: document.getElementById('idle-desc'),
    idleStarsLabel: document.getElementById('idle-stars-label'),
    idleListsGrid: document.getElementById('idle-lists-grid'),
    listsAllBtn: document.getElementById('btn-lists-all'),
    listsOneBtn: document.getElementById('btn-lists-one'),
    idleMeta: document.getElementById('idle-meta'),
    startBtn: document.getElementById('btn-start'),

    // Flashcard
    flashcardView: document.getElementById('view-flashcard'),
    flashcardEl: document.getElementById('flashcard'),
    cardListBadge: document.getElementById('card-list-badge'),
    speakingIndicator: document.getElementById('speaking-indicator'),
    speakRepeatBtn: document.getElementById('btn-speak-repeat'),
    speakSlowBtn: document.getElementById('btn-speak-slow'),
    speakWordBtn: document.getElementById('btn-speak-word'),
    cardSentenceClue: document.getElementById('card-sentence-clue'),
    revealBtn: document.getElementById('btn-reveal-word'),
    revealedWordEl: document.getElementById('revealed-word'),
    actionButtons: document.getElementById('action-buttons'),
    wrongBtn: document.getElementById('btn-wrong'),
    correctBtn: document.getElementById('btn-correct'),

    // Batch dictating
    batchDictView: document.getElementById('view-batch-dictating'),
    batchProgressPill: document.getElementById('batch-progress-pill'),
    batchSpeakingIndicator: document.getElementById('batch-speaking-indicator'),
    batchWordNumber: document.getElementById('batch-word-number'),
    batchRepeatBtn: document.getElementById('btn-batch-repeat'),
    batchSlowBtn: document.getElementById('btn-batch-slow'),
    batchWordOnlyBtn: document.getElementById('btn-batch-word-only'),
    batchSentenceClue: document.getElementById('batch-sentence-clue'),
    batchParentPeek: document.getElementById('batch-parent-peek'),
    batchPrevBtn: document.getElementById('btn-batch-prev'),
    batchNextBtn: document.getElementById('btn-batch-next'),

    // Batch review
    batchReviewView: document.getElementById('view-batch-review'),
    batchReviewList: document.getElementById('batch-review-list'),
    batchReviewCounter: document.getElementById('batch-review-counter'),
    submitReviewBtn: document.getElementById('btn-submit-review'),

    // Batch done
    batchDoneView: document.getElementById('view-batch-done'),
    confettiLayer: document.getElementById('confetti-layer'),
    resultEmoji: document.getElementById('result-emoji'),
    resultTitle: document.getElementById('result-title'),
    resultSubtitle: document.getElementById('result-subtitle'),
    resultMissedBox: document.getElementById('result-missed-box'),
    replayBatchBtn: document.getElementById('btn-replay-batch'),
    backHomeBtn: document.getElementById('btn-back-home'),

    // Settings Modal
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

    rateSlider: document.getElementById('setting-rate-slider'),
    rateValueLabel: document.getElementById('setting-rate-value'),
    rateMinusBtn: document.getElementById('btn-rate-minus'),
    ratePlusBtn: document.getElementById('btn-rate-plus'),
    sentenceToggle: document.getElementById('setting-sentence-toggle'),
    soundToggle: document.getElementById('setting-sound-toggle'),
    settingsParentZone: document.getElementById('settings-parent-zone'),
    resetProgressBtn: document.getElementById('btn-reset-progress'),

    // Stats Modal
    statsModal: document.getElementById('modal-stats'),
    closeStatsBtn: document.getElementById('btn-close-stats'),
    statsSummary: document.getElementById('stats-summary'),
    weakList: document.getElementById('stats-weak-list'),
    listsAccordion: document.getElementById('stats-lists-accordion'),
    statsParentZone: document.getElementById('stats-parent-zone'),
    statsResetProgressBtn: document.getElementById('btn-stats-reset-progress')
  };

  function showToast(text, variant = 'good', durationMs = 1400) {
    if (toastTimeout) clearTimeout(toastTimeout);
    el.toast.textContent = text;
    el.toast.className = `feedback-toast visible ${variant}`;
    toastTimeout = setTimeout(() => {
      el.toast.classList.remove('visible');
    }, durationMs);
  }

  function spawnConfettiInto(container, count = 40, oneShot = false) {
    container.innerHTML = '';
    const colors = ['#facc15', '#4ade80', '#38bdf8', '#f472b6', '#fb923c', '#a78bfa'];
    for (let i = 0; i < count; i++) {
      const piece = document.createElement('span');
      piece.className = `confetti-piece ${oneShot ? 'one-shot' : ''}`;
      piece.style.left = `${Math.random() * 100}%`;
      piece.style.backgroundColor = colors[i % colors.length];
      piece.style.animationDelay = `${(Math.random() * 0.5).toFixed(2)}s`;
      piece.style.animationDuration = `${(1.6 + Math.random() * 1.1).toFixed(2)}s`;
      piece.style.transform = `rotate(${Math.floor(Math.random() * 360)}deg)`;
      container.appendChild(piece);
    }
  }

  function launchStarBurstConfetti() {
    if (globalConfettiTimeout) clearTimeout(globalConfettiTimeout);
    spawnConfettiInto(el.globalConfetti, 28, true);
    globalConfettiTimeout = setTimeout(() => {
      el.globalConfetti.innerHTML = '';
    }, 2900);
  }

  function persistProgressFromSnapshot(snap, batchPerfect = false) {
    const prevStats = cloneStatsSnapshot(progress.statsById);
    progress.statsById = snap.statsById;
    if (batchPerfect) {
      progress.perfectBatches = (progress.perfectBatches || 0) + 1;
    }
    progress = saveProgress(storage, progress);
    return detectNewlyStarredLists(prevStats, progress.statsById);
  }

  function speakCurrentWord({ slow = false, wordOnly = false } = {}) {
    const snap = session.snapshot();
    const wordEntry = snap.currentWord;
    if (!wordEntry) return;
    if (!isSpeechSupported()) {
      showToast('Voix non disponible sur ce navigateur', 'neutral', 1800);
      return;
    }
    const rate = slow ? 0.62 : settings.speechRate;
    const includeSentence = !wordOnly && settings.includeSentence;
    speakDictation(wordEntry, {
      rate,
      includeSentence,
      onSpeakingChange: (speaking) => {
        el.speakingIndicator.hidden = !speaking;
        el.batchSpeakingIndicator.hidden = !speaking;
      }
    });
  }

  function buildNewSession() {
    if (pendingUpdateReload) {
      window.location.reload();
      return;
    }
    stopSpeech();
    session = createSession({
      mode,
      listIds: settings.enabledLists,
      batchSize: 10,
      initialStats: progress.statsById
    });
    lastSpokenKey = null;
    el.confettiLayer.innerHTML = '';
    render();
  }

  function updateWordToggleUi() {
    if (settings.showWord) {
      el.toggleWordIcon.textContent = '👁';
      el.toggleWordLabel.textContent = 'Parent';
      el.toggleWordBtn.setAttribute('aria-pressed', 'true');
      el.toggleWordBtn.title = 'Mot visible (Mode Parent) — toucher pour passer en Mode Enfant';
    } else {
      el.toggleWordIcon.textContent = '🙈';
      el.toggleWordLabel.textContent = 'Enfant';
      el.toggleWordBtn.setAttribute('aria-pressed', 'false');
      el.toggleWordBtn.title = 'Mot caché jusqu’à la correction (Mode Enfant)';
    }
  }

  function renderIdleListPicker() {
    const mastery = getAllListMasteries(progress.statsById);
    el.idleStarsLabel.textContent = mastery.allStarred
      ? '👑 14 / 14 listes maîtrisées !'
      : `⭐ ${mastery.totalStars} / 14 listes maîtrisées`;

    el.idleListsGrid.innerHTML = '';
    for (const item of mastery.lists) {
      const selected = settings.enabledLists.includes(item.listId);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `list-chip ${selected ? 'selected' : ''} ${item.starred ? 'starred' : ''}`;
      btn.setAttribute('aria-pressed', String(selected));
      btn.title = `Liste ${item.listId} (${item.mastered}/${item.total} maîtrisés)`;
      btn.innerHTML = `<span>${item.listId}</span><span class="chip-star">${item.starred ? '⭐' : ''}</span>`;
      btn.addEventListener('click', () => {
        const next = new Set(settings.enabledLists);
        if (next.has(item.listId)) {
          if (next.size <= 1) {
            showToast('Garde au moins une liste !', 'bad');
            return;
          }
          next.delete(item.listId);
        } else {
          next.add(item.listId);
        }
        settings = saveSettings(storage, {
          ...settings,
          enabledLists: Array.from(next).sort((a, b) => a - b)
        });
        buildNewSession();
      });
      el.idleListsGrid.appendChild(btn);
    }
  }

  function render() {
    const snap = session.snapshot();

    el.modeFlashcardBtn.classList.toggle('active', mode === 'flashcard');
    el.modeBatchBtn.classList.toggle('active', mode === 'batch');
    el.modeFlashcardBtn.setAttribute('aria-selected', String(mode === 'flashcard'));
    el.modeBatchBtn.setAttribute('aria-selected', String(mode === 'batch'));
    updateWordToggleUi();

    el.idleView.hidden = true;
    el.flashcardView.hidden = true;
    el.batchDictView.hidden = true;
    el.batchReviewView.hidden = true;
    el.batchDoneView.hidden = true;
    el.statusBar.hidden = true;

    if (snap.status === 'idle') {
      el.idleView.hidden = false;
      renderIdleListPicker();

      const listsLabel =
        settings.enabledLists.length === ALL_LIST_IDS.length
          ? `Toutes les listes (${snap.totalWordsInPool} mots)`
          : settings.enabledLists.length === 1
            ? `Liste ${settings.enabledLists[0]} (${snap.totalWordsInPool} mots)`
            : `${settings.enabledLists.length} listes (${snap.totalWordsInPool} mots)`;

      if (mode === 'flashcard') {
        el.idleTitle.textContent = 'Prêt pour la dictée ? ✏️';
        el.idleDesc.textContent =
          'Écoute le mot, écris-le sur ton cahier, puis vérifie la correction ! Les mots ratés reviennent plus souvent.';
        el.startBtn.textContent = 'C’est parti !';
      } else {
        const batchLen = snap.totalWordsInPool <= 12 ? snap.totalWordsInPool : 10;
        el.idleTitle.textContent = `Dictée de ${batchLen} mots 📋`;
        el.idleDesc.textContent =
          'Écris toute la série sur ton cahier à ton rythme, puis corrige toute la feuille d’un seul coup avec un adulte !';
        el.startBtn.textContent = 'Lancer la dictée !';
      }

      const weakLabel = snap.weakCount > 0 ? ` · ${snap.weakCount} à revoir` : '';
      el.idleMeta.textContent = `${listsLabel}${weakLabel}`;
      return;
    }

    if (snap.status === 'active') {
      el.statusBar.hidden = false;
      el.flashcardView.hidden = false;

      if (snap.phase === 'initial') {
        const num = snap.totalWordsInPool - snap.initialRemaining;
        el.phaseBadge.textContent = `Tour initial · ${num}/${snap.totalWordsInPool}`;
        el.phaseBadge.className = 'pill-badge phase-initial';
      } else {
        el.phaseBadge.textContent = '🎯 Révision ciblée';
        el.phaseBadge.className = 'pill-badge phase-adaptive';
      }
      el.streakBadge.textContent = `🔥 ${snap.currentStreak}`;
      el.streakBadge.hidden = false;
      el.weakBadge.textContent = `À revoir : ${snap.weakCount}`;
      el.weakBadge.hidden = snap.weakCount === 0;

      if (snap.currentWord) {
        el.cardListBadge.textContent = `Liste ${snap.currentWord.listId}`;
        el.cardSentenceClue.innerHTML = renderMaskedSentenceHtml(snap.currentWord);

        const canGrade = snap.revealed || settings.showWord;
        el.revealBtn.hidden = canGrade;
        el.revealedWordEl.hidden = !canGrade;
        el.revealedWordEl.innerHTML = renderTrappedWordHtml(snap.currentWord.word);
        el.revealedWordEl.classList.toggle('parent-preview', settings.showWord && !snap.revealed);

        el.actionButtons.classList.toggle('dimmed', !canGrade);
        el.wrongBtn.disabled = !canGrade;
        el.correctBtn.disabled = !canGrade;

        const speakKey = `fc-${snap.currentWord.id}-${snap.correctCount}-${snap.wrongCount}`;
        if (speakKey !== lastSpokenKey) {
          lastSpokenKey = speakKey;
          el.flashcardEl.classList.remove('pop-in');
          void el.flashcardEl.offsetWidth;
          el.flashcardEl.classList.add('pop-in');
          speakCurrentWord();
        }
      }
      return;
    }

    if (snap.status === 'batch_dictating') {
      el.statusBar.hidden = false;
      el.batchDictView.hidden = false;

      const total = snap.batchWords.length;
      const num = snap.batchIndex + 1;
      el.phaseBadge.textContent = `Dictée · ${num}/${total}`;
      el.phaseBadge.className = 'pill-badge phase-initial';
      el.streakBadge.hidden = true;
      el.weakBadge.hidden = true;

      el.batchProgressPill.textContent = `Mot ${num} / ${total} · Liste ${snap.currentWord.listId}`;
      el.batchWordNumber.textContent = `N° ${num}`;
      el.batchSentenceClue.innerHTML = renderMaskedSentenceHtml(snap.currentWord);

      el.batchParentPeek.hidden = !settings.showWord;
      if (settings.showWord) {
        el.batchParentPeek.innerHTML = `👁 ${renderTrappedWordHtml(snap.currentWord.word)}`;
      }

      el.batchPrevBtn.disabled = snap.batchIndex === 0;
      el.batchNextBtn.textContent =
        snap.batchIndex === total - 1 ? 'Voir la correction 📋' : 'Mot suivant ➜';

      const speakKey = `batch-${snap.batchIndex}-${snap.currentWord.id}`;
      if (speakKey !== lastSpokenKey) {
        lastSpokenKey = speakKey;
        speakCurrentWord();
      }
      return;
    }

    if (snap.status === 'batch_review') {
      stopSpeech();
      el.statusBar.hidden = false;
      el.batchReviewView.hidden = false;
      el.phaseBadge.textContent = '📋 Correction';
      el.phaseBadge.className = 'pill-badge phase-adaptive';
      el.streakBadge.hidden = true;
      el.weakBadge.hidden = true;

      let okCount = 0;
      el.batchReviewList.innerHTML = '';
      snap.batchWords.forEach((w, idx) => {
        const isOk = snap.batchMarks[w.id] !== false;
        if (isOk) okCount += 1;
        const row = document.createElement('button');
        row.type = 'button';
        row.className = `review-row ${isOk ? '' : 'missed'}`;
        row.innerHTML = `
          <span class="review-word-left">
            <span class="review-num">${idx + 1}.</span>
            <span class="review-word-text">${renderTrappedWordHtml(w.word)}</span>
          </span>
          <span class="review-mark-badge">${isOk ? '✓ Juste' : '✗ Raté'}</span>
        `;
        row.addEventListener('click', () => {
          session.toggleBatchMark(w.id);
          render();
        });
        el.batchReviewList.appendChild(row);
      });
      el.batchReviewCounter.textContent = `${okCount} / ${snap.batchWords.length} justes`;
      return;
    }

    if (snap.status === 'batch_done') {
      el.batchDoneView.hidden = false;
      const res = snap.lastResult;
      if (res && res.perfect) {
        el.resultEmoji.textContent = '🏆';
        el.resultTitle.textContent = 'SANS FAUTE !';
        el.resultSubtitle.textContent = `${res.correctCount} / ${res.total} mots justes ! Bravo champion !`;
        el.resultMissedBox.hidden = true;
      } else if (res) {
        el.resultEmoji.textContent = res.correctCount >= res.total * 0.7 ? '🌟' : '💪';
        el.resultTitle.textContent = `${res.correctCount} / ${res.total} mots justes !`;
        el.resultSubtitle.textContent =
          'Les mots ratés reviendront plus souvent pour devenir faciles !';
        const missedWords = snap.batchWords.filter((w) => snap.batchMarks[w.id] === false);
        if (missedWords.length > 0) {
          el.resultMissedBox.hidden = false;
          el.resultMissedBox.innerHTML = `
            <div class="result-missed-title">Mots à revoir :</div>
            <div class="result-missed-chips">
              ${missedWords.map((w) => `<span class="weak-chip hot">${renderTrappedWordHtml(w.word)}</span>`).join('')}
            </div>
          `;
        } else {
          el.resultMissedBox.hidden = true;
        }
      }
    }
  }

  function handleFlashcardGrade(isCorrect) {
    unlockAudio();
    stopSpeech();
    const res = isCorrect ? session.recordCorrect() : session.recordWrong();
    if (!res) return;
    const snap = session.snapshot();
    const newlyStarred = persistProgressFromSnapshot(snap, false);

    if (newlyStarred.length > 0 && isCorrect) {
      playVictorySound(settings.soundEnabled);
      launchStarBurstConfetti();
      const label = newlyStarred.map((id) => `Liste ${id}`).join(', ');
      showToast(`⭐ Bravo ! ${label} maîtrisée !`, 'star', 2400);
    } else if (isCorrect) {
      playCorrectSound(settings.soundEnabled, snap.currentStreak);
      if (snap.currentStreak > 0 && snap.currentStreak % 5 === 0) {
        const cheer =
          MILESTONE_CHEERS[Math.min(MILESTONE_CHEERS.length - 1, Math.floor(snap.currentStreak / 5) - 1)];
        showToast(`${snap.currentStreak} de suite · ${cheer}`, 'milestone');
      } else {
        showToast(`✓ ${res.word.word}`, 'good');
      }
    } else {
      playWrongSound(settings.soundEnabled);
      showToast(`✗ À revoir : ${res.word.word}`, 'bad');
    }

    render();
  }

  function handleStopSession() {
    stopSpeech();
    const summary = session.stop();
    if (!summary) return;
    if (pendingUpdateReload) {
      window.location.reload();
      return;
    }
    const answered = summary.correctCount + summary.wrongCount;
    if (answered > 0) {
      showToast(`⏹ Arrêté · ${summary.correctCount} ✓ / ${summary.wrongCount} ✗`, 'neutral', 1800);
    } else {
      showToast('⏹ Dictée arrêtée', 'neutral', 1200);
    }
    buildNewSession();
  }

  // Settings Modal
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

  function disarmResetButtons() {
    resetConfirmArmed = false;
    for (const btn of [el.resetProgressBtn, el.statsResetProgressBtn]) {
      btn.textContent = '🗑 Réinitialiser les statistiques';
      btn.classList.remove('armed');
    }
  }

  function renderSettingsModal() {
    renderInstallGuide();
    el.rateSlider.value = String(settings.speechRate);
    el.rateValueLabel.textContent = `${settings.speechRate.toFixed(2).replace('.', ',')}×`;
    el.sentenceToggle.checked = settings.includeSentence;
    el.soundToggle.checked = settings.soundEnabled;
    disarmResetButtons();
    el.settingsParentZone.open = false;
  }

  function renderStatsModal() {
    const stats = progress.statsById || {};
    const mastery = getAllListMasteries(stats);
    let totalAttempts = 0;
    let totalCorrect = 0;
    const weakEntries = [];

    for (const list of WORD_LISTS) {
      for (const w of list.words) {
        const s = stats[w.id];
        if (s && s.attempts > 0) {
          totalAttempts += s.attempts;
          totalCorrect += s.correct || 0;
          if ((s.failScore || 0) > 0) {
            weakEntries.push({ word: w.word, listId: list.id, failScore: s.failScore });
          }
        }
      }
    }

    const accuracy = totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : 0;
    el.statsSummary.innerHTML = `
      <div class="mini-stat"><span class="mini-stat-val">${mastery.totalStars}/14 ⭐</span><span class="mini-stat-lbl">Listes maîtrisées</span></div>
      <div class="mini-stat"><span class="mini-stat-val">${accuracy}%</span><span class="mini-stat-lbl">Réussite (${totalAttempts})</span></div>
      <div class="mini-stat"><span class="mini-stat-val">${progress.perfectBatches || 0} 🏆</span><span class="mini-stat-lbl">Sans-faute</span></div>
    `;

    weakEntries.sort((a, b) => b.failScore - a.failScore);
    if (weakEntries.length === 0) {
      el.weakList.innerHTML = '<p class="muted-note">Aucun mot difficile pour le moment — bravo ! 🌟</p>';
    } else {
      el.weakList.innerHTML = weakEntries
        .slice(0, 16)
        .map(
          (item) =>
            `<span class="weak-chip ${item.failScore >= 4 ? 'hot' : ''}">${renderTrappedWordHtml(item.word)}</span>`
        )
        .join('');
    }

    el.listsAccordion.innerHTML = mastery.lists
      .map((m) => {
        const list = WORD_LISTS.find((l) => l.id === m.listId);
        const chipsHtml = list.words
          .map((w) => {
            const s = stats[w.id];
            let cls = 'unseen';
            if (s && s.attempts > 0) {
              cls = (s.failScore || 0) > 0 ? 'weak' : 'mastered';
            }
            return `<span class="word-status-chip ${cls}">${escapeHtml(w.word)}</span>`;
          })
          .join('');
        return `
          <details class="list-acc-item ${m.starred ? 'starred' : ''}">
            <summary class="list-acc-summary">
              <span>Liste ${m.listId} ${m.starred ? '⭐' : ''}</span>
              <span>${m.mastered}/${m.total}</span>
            </summary>
            <div class="list-acc-words">${chipsHtml}</div>
          </details>
        `;
      })
      .join('');

    disarmResetButtons();
    el.statsParentZone.open = false;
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

  // Event Listeners
  const handleFirstGestureUnlock = () => unlockAudio();
  document.addEventListener('pointerdown', handleFirstGestureUnlock, { passive: true });
  document.addEventListener('touchstart', handleFirstGestureUnlock, { passive: true });

  el.modeFlashcardBtn.addEventListener('click', () => {
    if (mode === 'flashcard') return;
    mode = 'flashcard';
    buildNewSession();
  });

  el.modeBatchBtn.addEventListener('click', () => {
    if (mode === 'batch') return;
    mode = 'batch';
    buildNewSession();
  });

  el.toggleWordBtn.addEventListener('click', () => {
    settings = saveSettings(storage, { ...settings, showWord: !settings.showWord });
    render();
  });

  el.listsAllBtn.addEventListener('click', () => {
    settings = saveSettings(storage, { ...settings, enabledLists: [...ALL_LIST_IDS] });
    buildNewSession();
  });

  el.listsOneBtn.addEventListener('click', () => {
    settings = saveSettings(storage, { ...settings, enabledLists: [1] });
    buildNewSession();
  });

  el.startBtn.addEventListener('click', () => {
    if (pendingUpdateReload) {
      window.location.reload();
      return;
    }
    unlockAudio();
    lastSpokenKey = null;
    session.start();
    render();
  });

  el.speakRepeatBtn.addEventListener('click', () => speakCurrentWord({ slow: false, wordOnly: false }));
  el.speakSlowBtn.addEventListener('click', () => speakCurrentWord({ slow: true, wordOnly: false }));
  el.speakWordBtn.addEventListener('click', () => speakCurrentWord({ slow: false, wordOnly: true }));

  el.revealBtn.addEventListener('click', () => {
    session.reveal();
    render();
  });

  el.correctBtn.addEventListener('click', () => handleFlashcardGrade(true));
  el.wrongBtn.addEventListener('click', () => handleFlashcardGrade(false));
  el.stopBtn.addEventListener('click', handleStopSession);

  // Batch controls
  el.batchRepeatBtn.addEventListener('click', () => speakCurrentWord({ slow: false, wordOnly: false }));
  el.batchSlowBtn.addEventListener('click', () => speakCurrentWord({ slow: true, wordOnly: false }));
  el.batchWordOnlyBtn.addEventListener('click', () => speakCurrentWord({ slow: false, wordOnly: true }));

  el.batchPrevBtn.addEventListener('click', () => {
    stopSpeech();
    if (session.prevBatchWord()) {
      lastSpokenKey = null;
      render();
    }
  });

  el.batchNextBtn.addEventListener('click', () => {
    stopSpeech();
    if (session.nextBatchWord()) {
      lastSpokenKey = null;
      render();
    }
  });

  el.submitReviewBtn.addEventListener('click', () => {
    unlockAudio();
    const res = session.submitBatchReview();
    if (!res) return;
    const snap = session.snapshot();
    const newlyStarred = persistProgressFromSnapshot(snap, res.perfect);

    if (res.perfect || newlyStarred.length > 0) {
      playVictorySound(settings.soundEnabled);
      spawnConfettiInto(el.confettiLayer, 44, false);
      if (newlyStarred.length > 0) {
        const label = newlyStarred.map((id) => `Liste ${id}`).join(', ');
        showToast(`⭐ Bravo ! ${label} maîtrisée !`, 'star', 2600);
      }
    } else {
      playCorrectSound(settings.soundEnabled, 1);
    }
    render();
  });

  el.replayBatchBtn.addEventListener('click', () => {
    if (pendingUpdateReload) {
      window.location.reload();
      return;
    }
    unlockAudio();
    el.confettiLayer.innerHTML = '';
    lastSpokenKey = null;
    session.start();
    render();
  });

  el.backHomeBtn.addEventListener('click', () => buildNewSession());

  // Settings Modal listeners
  el.openSettingsBtn.addEventListener('click', () => {
    renderSettingsModal();
    el.settingsModal.hidden = false;
  });
  el.closeSettingsBtn.addEventListener('click', () => {
    el.settingsModal.hidden = true;
  });
  el.settingsModal.addEventListener('click', (e) => {
    if (e.target === el.settingsModal) el.settingsModal.hidden = true;
  });

  function updateSpeechRate(val) {
    settings = saveSettings(storage, { ...settings, speechRate: Number(val) });
    el.rateSlider.value = String(settings.speechRate);
    el.rateValueLabel.textContent = `${settings.speechRate.toFixed(2).replace('.', ',')}×`;
  }

  el.rateSlider.addEventListener('input', () => updateSpeechRate(el.rateSlider.value));
  el.rateMinusBtn.addEventListener('click', () => updateSpeechRate(settings.speechRate - 0.1));
  el.ratePlusBtn.addEventListener('click', () => updateSpeechRate(settings.speechRate + 0.1));

  el.sentenceToggle.addEventListener('change', () => {
    settings = saveSettings(storage, { ...settings, includeSentence: el.sentenceToggle.checked });
  });

  el.soundToggle.addEventListener('change', () => {
    settings = saveSettings(storage, { ...settings, soundEnabled: el.soundToggle.checked });
  });

  el.resetProgressBtn.addEventListener('click', () => handleResetClick(el.resetProgressBtn));
  el.statsResetProgressBtn.addEventListener('click', () => handleResetClick(el.statsResetProgressBtn));

  // Stats Modal listeners
  el.openStatsBtn.addEventListener('click', () => {
    renderStatsModal();
    el.statsModal.hidden = false;
  });
  el.closeStatsBtn.addEventListener('click', () => {
    el.statsModal.hidden = true;
  });
  el.statsModal.addEventListener('click', (e) => {
    if (e.target === el.statsModal) el.statsModal.hidden = true;
  });

  // Install walkthrough listeners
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

  // Build Footer & Auto-Updating Offline PWA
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
      const snap = session ? session.snapshot() : null;
      if (snap && snap.status !== 'idle') {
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
            if (document.visibilityState === 'visible') checkUpdate();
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
