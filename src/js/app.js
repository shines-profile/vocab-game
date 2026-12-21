/* ============================================================
 * SpaceToeic.App — Main UI Controller & State Machine
 * Connects Home, Play, Pause, Summary, and CSV Import screens.
 * ============================================================ */
(function (global) {
  'use strict';

  var NS = global.SpaceToeic;
  var Assets = NS.Assets;
  var Storage = NS.Storage;
  var AudioMgr = NS.Audio;
  var CsvParser = NS.CsvParser;
  var Particles = NS.Particles;
  var Engine = NS.GameEngine;

  // ---------- Application State ----------
  var packs = (global.TOEIC_VOCAB_DATA && global.TOEIC_VOCAB_DATA.packs)
    ? JSON.parse(JSON.stringify(global.TOEIC_VOCAB_DATA.packs))
    : [];
  var settings = Storage.getSettings();
  var selectedPackId = settings.selectedPackId || (packs[0] && packs[0].id) || 'pack1';
  var session = null;
  var timerInterval = null;
  var hintCooldownInterval = null;
  var inputLocked = false;
  var fx = null;

  var ENCOURAGE_IDLE = [
    'Chọn đáp án đúng nhé! 🚀',
    'Cùng chinh phục dải ngân hà!',
    'Cần trợ giúp? Chạm Drone sao!',
    'Đọc kỹ nghĩa rồi chọn nha!'
  ];
  var ENCOURAGE_WIN = [
    'Chuẩn xác! Tuyệt vời! ✨',
    'Đỉnh cao phi hành gia! 🚀',
    'Chính xác 100%! Tiếp tục nào!',
    'Siêu tốc độ ánh sáng! ⚡'
  ];
  var ENCOURAGE_WRONG = [
    'Ôi trượt rồi! Thử lại nhé!',
    'Khiên giảm 1! Bình tĩnh nào!',
    'Suýt đúng rồi, chọn lại đi!'
  ];

  // ---------- DOM Cache ----------
  var $ = function (id) { return document.getElementById(id); };
  var dom = {};

  function cacheDom() {
    [
      'phoneFrame', 'fxCanvas', 'startScreen', 'homeScreen', 'playScreen',
      'startMascot', 'playerNameDisplay', 'openNameModalBtn', 'nameGateModal',
      'playerNameInput', 'saveNameBtn', 'nameSavedHint',
      'startRaceBtn', 'leaderboardList', 'backToStartBtn',
      'homeMascot', 'homeSubtitle', 'homeTotalStars',
      'packTabs', 'lessonBarTitle', 'roundPills', 'lessonGrid', 'homeFooterNote',
      'playBackBtn', 'playPauseBtn', 'hudScore', 'hudLives', 'hudLivesBox',
      'hudTimer', 'hudTimerBox', 'hudLessonTag', 'streakBadge', 'hudCounter',
      'questionCapsule', 'questionLabel', 'questionWord', 'meaningBatch',
      'progressDots', 'hexGridWrap', 'hexGrid',
      'feedbackStrip', 'robotMascot', 'robotBubble', 'hintDroneBtn',
      'hintCountBadge', 'droneHintImg', 'hintLabel',
      'pauseModal', 'pauseSub', 'pauseBgmBtn', 'pauseSfxBtn', 'pauseAccentBtn',
      'resumeBtn', 'restartFromPauseBtn', 'exitToHomeBtn',
      'summaryModal', 'summaryArt', 'summaryTitle', 'summarySub', 'summaryStars',
      'sumScore', 'sumAccuracy', 'sumStreak', 'reviewHeading', 'reviewList',
      'nextLessonBtn', 'replayBtn', 'summaryHomeBtn',
      'csvModal', 'csvTargetPack', 'csvFileInput', 'csvStatus', 'closeCsvModalBtn'
    ].forEach(function (id) {
      dom[id] = $(id);
    });
  }

  // ---------- Helpers ----------
  function formatTime(sec) {
    var s = Math.max(0, Math.floor(sec));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return m + ':' + (r < 10 ? '0' : '') + r;
  }

  function randomPick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function getSelectedPack() {
    for (var i = 0; i < packs.length; i++) {
      if (packs[i].id === selectedPackId) return packs[i];
    }
    return packs[0] || null;
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function syncAudioButtons() {
    AudioMgr.configure({
      bgmEnabled: settings.bgmEnabled,
      sfxEnabled: settings.sfxEnabled,
      voiceAccent: settings.voiceAccent
    });

    dom.pauseBgmBtn.classList.toggle('active', settings.bgmEnabled);
    dom.pauseBgmBtn.textContent = settings.bgmEnabled ? 'BẬT' : 'TẮT';

    dom.pauseSfxBtn.classList.toggle('active', settings.sfxEnabled);
    dom.pauseSfxBtn.textContent = settings.sfxEnabled ? 'BẬT' : 'TẮT';

    dom.pauseAccentBtn.textContent = settings.voiceAccent;
  }

  function toggleSetting(key) {
    AudioMgr.unlock();
    var patch = {};
    if (key === 'voiceAccent') {
      patch.voiceAccent = settings.voiceAccent === 'en-US' ? 'en-GB' : 'en-US';
    } else {
      patch[key] = !settings[key];
    }
    settings = Storage.updateSettings(patch);
    syncAudioButtons();
    AudioMgr.playPop();
  }

  function showScreen(name) {
    dom.startScreen.classList.add('hidden');
    if (dom.homeScreen) dom.homeScreen.classList.add('hidden');
    dom.playScreen.classList.add('hidden');
    dom.pauseModal.classList.add('hidden');
    dom.summaryModal.classList.add('hidden');

    if (name === 'play') {
      dom.playScreen.classList.remove('hidden');
      dom.phoneFrame.classList.remove('screen-home');
      dom.phoneFrame.classList.add('screen-play');
    } else {
      stopTimers();
      dom.startScreen.classList.remove('hidden');
      dom.phoneFrame.classList.add('screen-home');
      dom.phoneFrame.classList.remove('screen-play');
      renderStartScreen();
    }
    if (fx) fx.resize();
  }

  // ---------- START / ARENA SCREEN ----------
  function renderStartScreen() {
    var name = Storage.getPlayerName();
    if (dom.playerNameDisplay) {
      dom.playerNameDisplay.textContent = name || '—';
    }
    if (dom.playerNameInput) {
      dom.playerNameInput.value = name;
    }
    renderLeaderboard(dom.leaderboardList);
    if (!Storage.hasPlayerName() && dom.nameGateModal) {
      dom.nameGateModal.classList.remove('hidden');
      global.setTimeout(function () {
        if (dom.playerNameInput) dom.playerNameInput.focus();
      }, 120);
    } else if (dom.nameGateModal) {
      dom.nameGateModal.classList.add('hidden');
    }
  }

  function renderLeaderboard(container) {
    if (!container) return;
    var list = Storage.getLeaderboard();
    container.innerHTML = '';
    if (list.length === 0) {
      container.innerHTML = '<div style="text-align:center;padding:18px 12px;color:#8b5a2b;font-size:13px;font-weight:700;">Chưa có kỷ lục nào. Hãy chơi để ghi danh!</div>';
      return;
    }
    list.slice(0, 10).forEach(function (row, idx) {
      var rank = idx + 1;
      var el = document.createElement('div');
      el.className = 'lb-row' + (row.isCurrent ? ' is-me' : '');
      var rankCls = rank <= 3 ? (' top-' + rank) : '';
      el.innerHTML =
        '<span class="lb-rank' + rankCls + '">' + rank + '</span>' +
        '<span class="lb-name">' + escapeHtml(row.name) + '</span>' +
        '<span class="lb-score">' + (row.score || 0) + 'đ</span>';
      container.appendChild(el);
    });
  }

  function stopTimers() {
    if (timerInterval) {
      global.clearInterval(timerInterval);
      timerInterval = null;
    }
    if (hintCooldownInterval) {
      global.clearInterval(hintCooldownInterval);
      hintCooldownInterval = null;
    }
  }

  // ---------- HOME SCREEN ----------
  function renderHome() {
    var totals = Storage.getTotals();
    dom.homeTotalStars.textContent = totals.totalBestStars;

    var totalWords = packs.reduce(function (sum, p) { return sum + (p.wordCount || 0); }, 0);
    var totalLessons = packs.reduce(function (sum, p) { return sum + (p.lessonCount || 0); }, 0);
    dom.homeSubtitle.textContent = packs.length + ' gói • ' + totalLessons + ' bài • ' + totalWords + ' từ';

    // Pack tabs
    dom.packTabs.innerHTML = '';
    packs.forEach(function (pack) {
      var sum = Storage.getPackSummary(pack);
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pack-tab' + (pack.id === selectedPackId ? ' active' : '');
      btn.style.setProperty('--pack-accent', pack.accentColor || '#22d3ee');
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', pack.id === selectedPackId ? 'true' : 'false');
      btn.innerHTML =
        '<span class="pack-tab-badge">' + escapeHtml(pack.badge || ('GÓI ' + pack.number)) + '</span>' +
        '<span class="pack-tab-name">Gói ' + pack.number + '</span>' +
        '<span class="pack-tab-meta">' + pack.lessonCount + ' bài · ' + pack.wordCount + ' từ</span>' +
        '<span class="pack-tab-stars">★ ' + sum.stars + '/' + sum.maxStars + '</span>';
      btn.addEventListener('click', function () {
        AudioMgr.unlock();
        AudioMgr.playPop();
        selectedPackId = pack.id;
        settings = Storage.updateSettings({ selectedPackId: pack.id });
        renderHome();
      });
      dom.packTabs.appendChild(btn);
    });

    // Round length pills
    var pills = dom.roundPills.querySelectorAll('.round-pill');
    pills.forEach(function (pill) {
      pill.classList.toggle('active', pill.getAttribute('data-len') === settings.roundLength);
    });

    // Active pack lessons
    var pack = getSelectedPack();
    if (!pack) {
      dom.lessonGrid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:24px;color:#93c5fd;">Chưa có dữ liệu từ vựng. Hãy nạp file CSV!</div>';
      return;
    }

    dom.lessonBarTitle.innerHTML = escapeHtml(pack.title) + ' <span>(' + escapeHtml(pack.subtitle) + ')</span>';
    dom.lessonGrid.innerHTML = '';

    pack.lessons.forEach(function (lesson) {
      var prog = Storage.getLessonProgress(lesson.id);
      var card = document.createElement('button');
      card.type = 'button';
      card.className = 'lesson-card' + (prog.bestStars > 0 ? ' cleared' : '');

      var starsHtml = '';
      for (var s = 1; s <= 3; s++) {
        starsHtml += '<img class="star-pip' + (s <= prog.bestStars ? ' earned' : '') + '" src="' + Assets.PATHS.icon_star + '" alt="Sao">';
      }

      card.innerHTML =
        '<div class="lesson-card-top">' +
          '<span class="lesson-card-num">' + escapeHtml(lesson.title) + '</span>' +
          '<span class="lesson-card-words">' + lesson.wordCount + ' từ</span>' +
        '</div>' +
        '<div class="lesson-card-bottom">' +
          '<span class="star-row">' + starsHtml + '</span>' +
          '<span class="lesson-best">' + (prog.bestScore > 0 ? ('🏆 ' + prog.bestScore) : 'Chưa chơi') + '</span>' +
        '</div>';

      card.addEventListener('click', function () {
        AudioMgr.unlock();
        AudioMgr.playPop();
        startLesson(pack, lesson);
      });

      dom.lessonGrid.appendChild(card);
    });
  }

  // ---------- ENDLESS WAVE RACE (3 meanings per wave) ----------
  function startEndlessRace() {
    stopTimers();
    session = Engine.createWaveSession({
      allPacks: packs,
      pack: getSelectedPack()
    });
    inputLocked = false;
    dom.pauseModal.classList.add('hidden');
    dom.summaryModal.classList.add('hidden');
    dom.questionCapsule.classList.remove('hidden');
    if (dom.questionLabel) dom.questionLabel.textContent = 'Chọn từ tiếng Anh tương ứng';
    dom.meaningBatch.classList.add('hidden');
    dom.progressDots.classList.remove('hidden');
    showScreen('play');
    setRobotMood('idle', 'Chọn từ khớp với nghĩa trên bảng nhé! 🚀');
    setFeedback('', '');
    updateHud();
    renderWave();
  }

  function renderWave() {
    if (!session || session.mode !== 'endless_wave') return;
    var wave = session.currentWave;
    if (!wave) return;

    var activeMeaning = wave.meanings[wave.activeMeaningIdx];
    if (activeMeaning) {
      dom.questionCapsule.className = 'question-capsule';
      if (dom.questionLabel) {
        dom.questionLabel.textContent = 'Chọn từ tiếng Anh tương ứng';
      }
      var meaningText = activeMeaning.target.meaning;
      dom.questionWord.textContent = meaningText;
      dom.questionWord.className = 'question-word' + (
        meaningText.length > 44 ? ' size-sm' : (meaningText.length > 26 ? ' size-md' : '')
      );
    }

    // Show 3 compact progress dots for the current wave
    dom.progressDots.innerHTML = '';
    wave.meanings.forEach(function (m, idx) {
      var dot = document.createElement('span');
      dot.className = 'prog-dot';
      if (m.matched) dot.classList.add('correct');
      else if (idx === wave.activeMeaningIdx) dot.classList.add('current');
      dom.progressDots.appendChild(dot);
    });

    // Keep the open 3-meaning list hidden
    dom.meaningBatch.classList.add('hidden');
    dom.meaningBatch.innerHTML = '';

    // Render 6 English choices
    dom.hexGrid.innerHTML = '';
    wave.choices.forEach(function (choice, idx) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hex-choice'
        + (choice.eliminated ? ' eliminated' : '')
        + (choice.matched ? ' matched' : '');
      btn.setAttribute('data-idx', String(idx));
      btn.disabled = !!choice.eliminated || !!choice.matched;

      var lenCls = choice.word.length > 18 ? 'len-lg' : (choice.word.length > 12 ? 'len-md' : '');
      btn.innerHTML =
        '<div class="hex-frame-outer">' +
          '<div class="hex-frame-inner">' +
            '<span class="hex-word ' + lenCls + '">' + escapeHtml(choice.word) + '</span>' +
          '</div>' +
        '</div>' +
        '<span class="hex-badge-icon" aria-hidden="true">' + (choice.matched ? '✓' : '') + '</span>';

      btn.addEventListener('click', function () {
        handleWaveChoice(idx, btn);
      });
      dom.hexGrid.appendChild(btn);
    });

    updateHud();
  }

  function handleWaveChoice(choiceIdx, btnEl) {
    if (!session || session.mode !== 'endless_wave' || session.status !== 'playing' || inputLocked) return;
    var wave = session.currentWave;
    var choice = wave.choices[choiceIdx];
    var activeMeaning = wave.meanings[wave.activeMeaningIdx];
    if (!choice || choice.eliminated || choice.matched || !activeMeaning || activeMeaning.matched) return;

    AudioMgr.unlock();
    activeMeaning.attempts += 1;

    if (choice.targetIdx === activeMeaning.idx) {
      // Correct match!
      activeMeaning.matched = true;
      choice.matched = true;
      wave.matchedCount += 1;
      btnEl.classList.add('correct', 'matched');
      btnEl.disabled = true;
      btnEl.querySelector('.hex-badge-icon').textContent = '✓';

      var isFirstTry = activeMeaning.attempts === 1;
      if (isFirstTry) {
        session.correctCount += 1;
        session.streak += 1;
        session.maxStreak = Math.max(session.maxStreak, session.streak);
      }
      var bonus = isFirstTry ? (10 + Math.min(20, (session.streak - 1) * 2)) : 5;
      session.score += bonus;

      session.encountered.push({
        wordObj: activeMeaning.target,
        result: isFirstTry ? 'correct' : 'wrong',
        attempts: activeMeaning.attempts
      });

      AudioMgr.playCorrect();
      spawnFxSprite(btnEl, 'cozy_fx_burst_gold.png', 120);
      spawnScorePopup('+' + bonus + (session.streak >= 3 ? ' 🔥' : ''));
      setRobotMood('win', randomPick(ENCOURAGE_WIN));
      setFeedback(activeMeaning.target.word + (activeMeaning.target.ipa ? '  ' + activeMeaning.target.ipa : ''), 'ok');

      if (wave.matchedCount >= wave.meanings.length) {
        // Wave cleared! Silently spawn next wave after a short beat
        inputLocked = true;
        session.score += 15;
        spawnScorePopup('+15');
        setRobotMood('win', randomPick(ENCOURAGE_WIN));
        updateHud();
        global.setTimeout(function () {
          if (!session || session.status !== 'playing') return;
          Engine.buildWave(session);
          inputLocked = false;
          setRobotMood('idle', randomPick(ENCOURAGE_IDLE));
          setFeedback('', '');
          renderWave();
        }, 700);
      } else {
        // Advance active meaning to next unmatched slot
        for (var i = 0; i < wave.meanings.length; i++) {
          if (!wave.meanings[i].matched) {
            wave.activeMeaningIdx = i;
            break;
          }
        }
        renderWave();
      }
    } else {
      // Wrong pick!
      btnEl.classList.add('wrong');
      btnEl.querySelector('.hex-badge-icon').textContent = '✗';
      if (activeMeaning.attempts === 1) session.wrongCount += 1;
      session.streak = 0;
      session.lives = Math.max(0, session.lives - 1);

      AudioMgr.playWrong();
      spawnFxSprite(btnEl, 'cozy_fx_crumbs.png', 100);
      setRobotMood('sad', randomPick(ENCOURAGE_WRONG));
      updateHud();

      if (session.lives <= 0) {
        inputLocked = true;
        setFeedback('Hết tim rồi! Tổng điểm: ' + session.score, 'err');
        global.setTimeout(function () {
          finishWaveGameOver();
        }, 1050);
      } else {
        setFeedback('Chưa chính xác! Còn ' + session.lives + ' tim', 'err');
        global.setTimeout(function () {
          if (!btnEl) return;
          btnEl.classList.remove('wrong');
          btnEl.querySelector('.hex-badge-icon').textContent = '';
        }, 420);
      }
    }
  }

  function finishWaveGameOver() {
    if (!session || session.status === 'gameover_lives') return;
    stopTimers();
    session.status = 'gameover_lives';
    inputLocked = true;

    AudioMgr.playGameOver();
    Assets.applyImage(dom.summaryArt, 'deco_trophy');

    var playerName = Storage.getPlayerName();
    var lbResult = Storage.addLeaderboardEntry({
      name: playerName,
      score: session.score,
      wave: session.wave,
      correct: session.correctCount
    });

    var answered = session.correctCount + session.wrongCount;
    var acc = answered > 0 ? Math.round((session.correctCount / answered) * 100) : 0;

    dom.summaryTitle.textContent = 'KẾT THÚC THI ĐUA!';
    dom.summarySub.textContent = playerName + ' đạt hạng #' + (lbResult.rank > 0 ? lbResult.rank : '-') + ' • ' + session.correctCount + ' câu đúng';

    var starsEarned = session.wave >= 8 ? 3 : (session.wave >= 4 ? 2 : 1);
    dom.summaryStars.querySelectorAll('img').forEach(function (img, idx) {
      img.classList.toggle('earned', idx < starsEarned);
    });

    dom.sumScore.textContent = session.score;
    dom.sumAccuracy.textContent = acc + '%';
    dom.sumStreak.textContent = session.maxStreak;

    dom.nextLessonBtn.style.display = 'none';
    dom.summaryHomeBtn.textContent = '🏆 Bảng xếp hạng';

    dom.reviewHeading.textContent = 'Top bảng xếp hạng';
    renderLeaderboard(dom.reviewList);

    dom.summaryModal.classList.remove('hidden');
  }

  // ---------- GAMEPLAY ----------
  function startLesson(pack, lesson) {
    stopTimers();
    session = Engine.createSession({
      pack: pack,
      lesson: lesson,
      allPacks: packs,
      roundLength: settings.roundLength
    });
    inputLocked = false;
    dom.pauseModal.classList.add('hidden');
    dom.summaryModal.classList.add('hidden');
    dom.questionCapsule.classList.remove('hidden');
    if (dom.questionLabel) dom.questionLabel.textContent = 'Chọn từ tiếng Anh tương ứng';
    dom.meaningBatch.classList.add('hidden');
    dom.progressDots.classList.remove('hidden');
    dom.summaryHomeBtn.textContent = '⌂ Chọn bài';
    showScreen('play');
    setRobotMood('idle', randomPick(ENCOURAGE_IDLE));
    setFeedback('', '');
    updateHud();
    renderQuestion();
    startTimer();
  }

  function startTimer() {
    if (timerInterval) global.clearInterval(timerInterval);
    timerInterval = global.setInterval(function () {
      if (!session || session.status !== 'playing') return;
      session.timeLeft -= 1;
      updateHudTimer();
      if (session.timeLeft <= 0) {
        session.timeLeft = 0;
        updateHudTimer();
        finishRound('gameover_time');
      }
    }, 1000);
  }

  function updateHudTimer() {
    if (!session) return;
    dom.hudTimer.textContent = formatTime(session.timeLeft);
    dom.hudTimerBox.classList.toggle('warn', session.timeLeft <= 25 && session.timeLeft > 10);
    dom.hudTimerBox.classList.toggle('danger', session.timeLeft <= 10);
  }

  function updateHud() {
    if (!session) return;
    dom.hudScore.textContent = session.score;
    dom.hudLives.textContent = session.lives;
    dom.hudLivesBox.classList.toggle('danger', session.lives <= 1);
    if (session.mode === 'endless_wave') {
      dom.hudLessonTag.textContent = '🏆 Đua: ' + Storage.getPlayerName();
      dom.hudCounter.textContent = '✓ ' + session.correctCount;
      dom.hudTimer.textContent = '∞';
      dom.hudTimerBox.classList.remove('warn', 'danger');
    } else {
      dom.hudLessonTag.textContent = 'Gói ' + session.pack.number + ' · ' + session.lesson.title;
      dom.hudCounter.textContent = (Math.min(session.currentIndex + 1, session.questions.length)) + '/' + session.questions.length;
      updateHudTimer();
    }

    if (session.streak >= 2) {
      dom.streakBadge.textContent = '🔥 Chuỗi x' + session.streak;
      dom.streakBadge.classList.add('visible');
    } else {
      dom.streakBadge.classList.remove('visible');
    }

    updateHintUi();
  }

  function updateHintUi() {
    if (!session) return;
    dom.hintCountBadge.textContent = session.hintsLeft;
    var disabled = session.hintsLeft <= 0 || session.hintCooldown > 0 || inputLocked || session.status !== 'playing';
    dom.hintDroneBtn.disabled = disabled;
    if (session.hintsLeft <= 0) {
      dom.hintLabel.textContent = 'Hết';
    } else if (session.hintCooldown > 0) {
      dom.hintLabel.textContent = session.hintCooldown + 's';
    } else {
      dom.hintLabel.textContent = 'Gợi ý';
    }
  }

  function setRobotMood(mood, bubbleText) {
    var key = mood === 'win' ? 'robot_win' : (mood === 'sad' ? 'robot_sad' : 'robot_idle');
    dom.robotMascot.className = 'robot-img mood-' + mood;
    Assets.applyImage(dom.robotMascot, key);
    if (bubbleText) dom.robotBubble.textContent = bubbleText;
  }

  function setFeedback(text, kind) {
    dom.feedbackStrip.textContent = text;
    dom.feedbackStrip.className = 'feedback-strip' + (kind ? ' ' + kind : '');
  }

  function spawnScorePopup(text) {
    var el = document.createElement('div');
    el.className = 'score-float';
    el.textContent = text;
    dom.hexGridWrap.appendChild(el);
    global.setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 980);
  }

  function spawnFxSprite(el, imgFile, size) {
    if (!el || !dom.phoneFrame) return;
    var pRect = dom.phoneFrame.getBoundingClientRect();
    var rect = el.getBoundingClientRect();
    var img = document.createElement('img');
    img.src = 'public/assets/images/' + imgFile;
    img.className = 'fx-sprite-burst';
    img.style.left = (rect.left - pRect.left + rect.width / 2) + 'px';
    img.style.top = (rect.top - pRect.top + rect.height / 2) + 'px';
    if (size) {
      img.style.width = size + 'px';
      img.style.height = size + 'px';
    }
    dom.phoneFrame.appendChild(img);
    global.setTimeout(function () {
      if (img.parentNode) img.parentNode.removeChild(img);
    }, 700);
  }

  function renderProgressDots() {
    dom.progressDots.innerHTML = '';
    session.questions.forEach(function (q, idx) {
      var dot = document.createElement('span');
      dot.className = 'prog-dot';
      if (q.status === 'correct') dot.classList.add('correct');
      else if (q.status === 'wrong') dot.classList.add('wrong');
      else if (idx === session.currentIndex) dot.classList.add('current');
      dom.progressDots.appendChild(dot);
    });
  }

  function renderQuestion() {
    if (!session || session.currentIndex >= session.questions.length) {
      finishRound('victory');
      return;
    }

    var q = session.questions[session.currentIndex];
    dom.questionCapsule.className = 'question-capsule';
    var meaning = q.target.meaning;
    dom.questionWord.textContent = meaning;
    dom.questionWord.className = 'question-word' + (
      meaning.length > 44 ? ' size-sm' : (meaning.length > 26 ? ' size-md' : '')
    );

    renderProgressDots();
    updateHud();

    dom.hexGrid.innerHTML = '';
    q.choices.forEach(function (choice, idx) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hex-choice' + (choice.eliminated ? ' eliminated' : '');
      btn.setAttribute('data-idx', String(idx));
      btn.disabled = !!choice.eliminated;

      var lenCls = choice.word.length > 18 ? 'len-lg' : (choice.word.length > 12 ? 'len-md' : '');
      btn.innerHTML =
        '<div class="hex-frame-outer">' +
          '<div class="hex-frame-inner">' +
            '<span class="hex-word ' + lenCls + '">' + escapeHtml(choice.word) + '</span>' +
          '</div>' +
        '</div>' +
        '<span class="hex-badge-icon" aria-hidden="true"></span>';

      btn.addEventListener('click', function () {
        handleChoice(idx, btn);
      });
      dom.hexGrid.appendChild(btn);
    });
  }

  function handleChoice(choiceIdx, btnEl) {
    if (!session || session.status !== 'playing' || inputLocked) return;
    var q = session.questions[session.currentIndex];
    if (!q) return;
    var choice = q.choices[choiceIdx];
    if (!choice || choice.eliminated) return;

    AudioMgr.unlock();
    q.attempts += 1;

    if (choice.isCorrect) {
      // Correct answer!
      inputLocked = true;
      btnEl.classList.add('correct');
      btnEl.querySelector('.hex-badge-icon').textContent = '✓';
      dom.questionCapsule.classList.add('state-correct');

      var isFirstTry = q.attempts === 1;
      if (isFirstTry) {
        q.status = 'correct';
        session.correctCount += 1;
        session.streak += 1;
        session.maxStreak = Math.max(session.maxStreak, session.streak);
      } else {
        // Answered after an earlier wrong pick on this same question
        q.status = 'wrong';
      }

      var bonus = isFirstTry ? (10 + Math.min(20, (session.streak - 1) * 3)) : 5;
      session.score += bonus;

      // Track encountered word once
      session.encountered.push({
        wordObj: q.target,
        result: isFirstTry ? 'correct' : 'wrong',
        attempts: q.attempts
      });

      AudioMgr.playCorrect();
      spawnFxSprite(btnEl, 'cozy_fx_burst_gold.png', 132);
      spawnFxSprite(btnEl, 'cozy_fx_sparkle_gold.png', 112);
      if (fx) {
        fx.burstAtElement(btnEl, {
          count: 28,
          colors: ['#67f3ff', '#34d399', '#facc15', '#ffffff'],
          speed: 240,
          lift: 60
        });
      }
      spawnScorePopup('+' + bonus + (session.streak >= 3 ? ' 🔥' : ''));
      setRobotMood('win', randomPick(ENCOURAGE_WIN));
      setFeedback(q.target.word + (q.target.ipa ? '  ' + q.target.ipa : ''), 'ok');
      updateHud();
      renderProgressDots();

      global.setTimeout(function () {
        if (!session || session.status !== 'playing') return;
        session.currentIndex += 1;
        inputLocked = false;
        if (session.currentIndex >= session.questions.length) {
          finishRound('victory');
        } else {
          setRobotMood('idle', randomPick(ENCOURAGE_IDLE));
          setFeedback('', '');
          renderQuestion();
        }
      }, 980);
    } else {
      // Wrong answer!
      btnEl.classList.add('wrong');
      btnEl.querySelector('.hex-badge-icon').textContent = '✗';
      btnEl.disabled = true;
      choice.eliminated = true;
      dom.questionCapsule.classList.remove('state-wrong');
      // Force reflow so shake replays
      void dom.questionCapsule.offsetWidth;
      dom.questionCapsule.classList.add('state-wrong');

      if (q.attempts === 1) {
        session.wrongCount += 1;
      }
      session.streak = 0;
      session.lives = Math.max(0, session.lives - 1);

      AudioMgr.playWrong();
      spawnFxSprite(btnEl, 'cozy_fx_crumbs.png', 110);
      if (fx) {
        fx.burstAtElement(btnEl, {
          count: 14,
          colors: ['#fb7185', '#f43f5e', '#fde047'],
          speed: 140,
          gravity: 280,
          shape: 'circle'
        });
      }
      setRobotMood('sad', randomPick(ENCOURAGE_WRONG));
      updateHud();

      if (session.lives <= 0) {
        inputLocked = true;
        q.status = 'wrong';
        // Highlight correct tile briefly before Game Over
        var allBtns = dom.hexGrid.querySelectorAll('.hex-choice');
        q.choices.forEach(function (c, i) {
          if (c.isCorrect && allBtns[i]) {
            allBtns[i].classList.add('correct');
            allBtns[i].querySelector('.hex-badge-icon').textContent = '✓';
          }
        });
        session.encountered.push({
          wordObj: q.target,
          result: 'wrong',
          attempts: q.attempts
        });
        setFeedback('Đáp án đúng: ' + q.target.word, 'err');
        renderProgressDots();

        global.setTimeout(function () {
          finishRound('gameover_lives');
        }, 1250);
      } else {
        setFeedback('Chưa chính xác! Khiên còn ' + session.lives, 'err');
        global.setTimeout(function () {
          if (!btnEl) return;
          btnEl.classList.remove('wrong');
          btnEl.classList.add('eliminated');
          dom.questionCapsule.classList.remove('state-wrong');
        }, 420);
      }
    }
  }

  function triggerHint() {
    if (!session || session.status !== 'playing' || inputLocked) return;
    if (session.hintsLeft <= 0 || session.hintCooldown > 0) return;

    if (session.mode === 'endless_wave') {
      var wave = session.currentWave;
      var active = wave && wave.meanings[wave.activeMeaningIdx];
      if (!wave || !active || active.matched) return;
      var wrongWaveIdx = [];
      wave.choices.forEach(function (c, idx) {
        if (c.targetIdx !== active.idx && !c.eliminated && !c.matched) wrongWaveIdx.push(idx);
      });
      if (wrongWaveIdx.length === 0) return;
      AudioMgr.unlock();
      AudioMgr.playHint();
      session.hintsLeft -= 1;
      var picked = Engine.shuffle(wrongWaveIdx).slice(0, Math.min(2, wrongWaveIdx.length));
      var wBtns = dom.hexGrid.querySelectorAll('.hex-choice');
      picked.forEach(function (idx) {
        wave.choices[idx].eliminated = true;
        if (wBtns[idx]) {
          wBtns[idx].disabled = true;
          wBtns[idx].classList.add('eliminated');
          spawnFxSprite(wBtns[idx], 'cozy_fx_splash.png', 90);
        }
      });
      setFeedback('Đã loại ' + picked.length + ' đáp án không khớp nghĩa số ' + (wave.activeMeaningIdx + 1) + '!', 'info');
      session.hintCooldown = 4;
      updateHintUi();
      if (hintCooldownInterval) global.clearInterval(hintCooldownInterval);
      hintCooldownInterval = global.setInterval(function () {
        if (!session || session.status !== 'playing') return;
        session.hintCooldown = Math.max(0, session.hintCooldown - 1);
        updateHintUi();
        if (session.hintCooldown <= 0) {
          global.clearInterval(hintCooldownInterval);
          hintCooldownInterval = null;
        }
      }, 1000);
      return;
    }

    var q = session.questions[session.currentIndex];
    if (!q) return;

    var wrongIndices = [];
    q.choices.forEach(function (c, idx) {
      if (!c.isCorrect && !c.eliminated) wrongIndices.push(idx);
    });

    if (wrongIndices.length === 0) return;

    AudioMgr.unlock();
    AudioMgr.playHint();
    session.hintsLeft -= 1;
    q.hintUsed = true;

    // Eliminate up to 2 wrong choices (keeping at least 2 tiles total)
    var toRemove = Engine.shuffle(wrongIndices).slice(0, Math.min(2, wrongIndices.length));
    var btns = dom.hexGrid.querySelectorAll('.hex-choice');
    toRemove.forEach(function (idx) {
      q.choices[idx].eliminated = true;
      if (btns[idx]) {
        btns[idx].disabled = true;
        btns[idx].classList.add('eliminated');
        spawnFxSprite(btns[idx], 'cozy_fx_splash.png', 96);
        if (fx) {
          fx.burstAtElement(btns[idx], {
            count: 10,
            colors: ['#facc15', '#67f3ff'],
            speed: 110,
            gravity: 60
          });
        }
      }
    });

    setFeedback('Drone sao đã loại ' + toRemove.length + ' đáp án nhiễu!', 'info');
    setRobotMood('idle', 'Mình loại bớt đáp án sai rồi nha! ✨');

    // Start short 4s cooldown
    session.hintCooldown = 4;
    updateHintUi();
    if (hintCooldownInterval) global.clearInterval(hintCooldownInterval);
    hintCooldownInterval = global.setInterval(function () {
      if (!session || session.status !== 'playing') return;
      session.hintCooldown = Math.max(0, session.hintCooldown - 1);
      updateHintUi();
      if (session.hintCooldown <= 0) {
        global.clearInterval(hintCooldownInterval);
        hintCooldownInterval = null;
      }
    }, 1000);
  }

  // ---------- PAUSE & SUMMARY ----------
  function pauseGame() {
    if (!session || session.status !== 'playing') return;
    session.status = 'paused';
    dom.pauseSub.textContent = session.mode === 'endless_wave'
      ? ('Đấu trường · ' + session.score + ' điểm')
      : ('Gói ' + session.pack.number + ' · ' + session.lesson.title + ' (' + formatTime(session.timeLeft) + ' còn lại)');
    dom.pauseModal.classList.remove('hidden');
    AudioMgr.playPop();
  }

  function resumeGame() {
    if (!session || session.status !== 'paused') return;
    session.status = 'playing';
    dom.pauseModal.classList.add('hidden');
    AudioMgr.playPop();
  }

  function finishRound(endStatus) {
    if (!session || session.status === 'victory' || session.status === 'gameover_lives' || session.status === 'gameover_time') {
      return;
    }
    stopTimers();
    session.status = endStatus;
    inputLocked = true;

    var summary = Engine.finalizeSummary(session);
    var saveResult = Storage.recordRound(session.lesson.id, summary);

    // Visual & Audio celebration or alert
    if (summary.completed) {
      AudioMgr.playVictory();
      Assets.applyImage(dom.summaryArt, 'deco_trophy');
      dom.summaryTitle.textContent = 'HOÀN THÀNH!';
      dom.summarySub.textContent = saveResult.isNewBestScore
        ? 'Kỷ lục mới! Xuất sắc quá phi hành gia! 🚀'
        : ('Gói ' + session.pack.number + ' · ' + session.lesson.title);
      if (fx) fx.celebrate();
    } else {
      AudioMgr.playGameOver();
      Assets.applyImage(dom.summaryArt, 'robot_sad');
      dom.summaryTitle.textContent = endStatus === 'gameover_time' ? 'HẾT GIỜ!' : 'HẾT KHIÊN!';
      dom.summarySub.textContent = 'Đừng nản nhé, ôn lại từ rồi bay tiếp!';
    }

    // 3 stars animation
    var starImgs = dom.summaryStars.querySelectorAll('img');
    starImgs.forEach(function (img, idx) {
      img.classList.toggle('earned', idx < summary.stars);
      img.style.animationDelay = (idx * 0.14) + 's';
    });

    dom.sumScore.textContent = summary.score;
    dom.sumAccuracy.textContent = summary.accuracy + '%';
    dom.sumStreak.textContent = summary.maxStreak;

    // Next lesson button availability
    var nextLesson = findNextLesson(session.pack, session.lesson);
    dom.nextLessonBtn.style.display = nextLesson ? 'inline-flex' : 'none';
    dom.nextLessonBtn.textContent = nextLesson ? ('➜ ' + nextLesson.title) : '➜ Bài tiếp theo';

    // Render encountered vocabulary review list
    dom.reviewHeading.textContent = 'Tổng hợp từ vựng (' + summary.encountered.length + ' từ)';
    dom.reviewList.innerHTML = '';

    summary.encountered.forEach(function (entry) {
      var w = entry.wordObj;
      var item = document.createElement('div');
      item.className = 'review-item res-' + entry.result;

      var badge = entry.result === 'correct' ? '✓ ' : (entry.result === 'wrong' ? '✗ ' : '• ');
      var posHtml = w.pos ? '<span class="review-pos">' + escapeHtml(w.pos) + '</span>' : '';
      var ipaHtml = w.ipa ? '<span class="review-ipa">' + escapeHtml(w.ipa) + '</span>' : '';
      var exHtml = (w.exEn || w.exVi)
        ? '<div class="review-example">' +
            (w.exEn ? '<div class="review-ex-en">' + escapeHtml(w.exEn) + '</div>' : '') +
            (w.exVi ? '<div class="review-ex-vi">' + escapeHtml(w.exVi) + '</div>' : '') +
          '</div>'
        : '';

      item.innerHTML =
        '<div class="review-top">' +
          '<div class="review-word-group">' +
            '<span class="review-word">' + badge + escapeHtml(w.word) + '</span>' +
            ipaHtml + posHtml +
          '</div>' +
          '<button type="button" class="review-speak-btn" title="Nghe phát âm ' + escapeHtml(w.word) + '">' +
            '<img src="' + Assets.PATHS.icon_speaker_space + '" alt="Nghe">' +
          '</button>' +
        '</div>' +
        '<div class="review-meaning">' + escapeHtml(w.meaning) + '</div>' +
        exHtml;

      var speakBtn = item.querySelector('.review-speak-btn');
      speakBtn.addEventListener('click', function () {
        AudioMgr.unlock();
        AudioMgr.speak(w.word, { accent: settings.voiceAccent });
      });

      dom.reviewList.appendChild(item);
    });

    dom.summaryModal.classList.remove('hidden');
  }

  function findNextLesson(pack, currentLesson) {
    var idx = -1;
    for (var i = 0; i < pack.lessons.length; i++) {
      if (pack.lessons[i].id === currentLesson.id) { idx = i; break; }
    }
    if (idx >= 0 && idx + 1 < pack.lessons.length) {
      return pack.lessons[idx + 1];
    }
    return null;
  }

  // ---------- LIVE CSV IMPORT ----------
  function handleCsvUpload(file) {
    if (!file) return;
    var targetId = dom.csvTargetPack.value;
    var reader = new FileReader();
    reader.onload = function (evt) {
      try {
        var text = evt.target.result;
        var idx = -1;
        for (var i = 0; i < packs.length; i++) {
          if (packs[i].id === targetId) { idx = i; break; }
        }
        var oldMeta = idx >= 0 ? packs[idx] : {
          id: targetId,
          number: parseInt(targetId.replace(/\D+/g, ''), 10) || 1,
          title: 'Gói tùy chỉnh',
          subtitle: 'Dữ liệu nạp từ CSV',
          badge: 'CSV MỚI',
          accentColor: '#22d3ee'
        };
        var normalized = CsvParser.normalizePackFromCsv(text, {
          id: oldMeta.id,
          number: oldMeta.number,
          sourceFile: file.name,
          title: oldMeta.title,
          subtitle: oldMeta.subtitle,
          badge: oldMeta.badge,
          accentColor: oldMeta.accentColor,
          planet: oldMeta.planet
        });
        if (!normalized.wordCount) {
          dom.csvStatus.style.color = '#fda4af';
          dom.csvStatus.textContent = 'Không tìm thấy dòng hợp lệ! Kiểm tra tên cột CSV.';
          return;
        }
        if (idx >= 0) packs[idx] = normalized;
        else packs.push(normalized);
        selectedPackId = normalized.id;
        dom.csvStatus.style.color = '#6ee7b7';
        dom.csvStatus.textContent = 'Đã nạp ' + normalized.wordCount + ' từ / ' + normalized.lessonCount + ' bài (lọc bỏ ' + normalized.droppedRows + ' dòng thiếu).';
        AudioMgr.playCorrect();
      spawnFxSprite(btnEl, 'cozy_fx_burst_gold.png', 132);
      spawnFxSprite(btnEl, 'cozy_fx_sparkle_gold.png', 112);
        renderHome();
      } catch (err) {
        dom.csvStatus.style.color = '#fda4af';
        dom.csvStatus.textContent = 'Lỗi đọc CSV: ' + err.message;
      }
    };
    reader.readAsText(file, 'UTF-8');
  }

  // ---------- EVENT BINDING ----------
  function bindEvents() {
    // Start / Arena screen
    if (dom.openNameModalBtn) {
      dom.openNameModalBtn.addEventListener('click', function () {
        AudioMgr.unlock();
        AudioMgr.playPop();
        if (dom.playerNameInput) dom.playerNameInput.value = Storage.getPlayerName();
        if (dom.nameSavedHint) dom.nameSavedHint.textContent = '';
        if (dom.nameGateModal) dom.nameGateModal.classList.remove('hidden');
        global.setTimeout(function () {
          if (dom.playerNameInput) dom.playerNameInput.focus();
        }, 100);
      });
    }
    if (dom.saveNameBtn) {
      dom.saveNameBtn.addEventListener('click', function () {
        AudioMgr.unlock();
        var raw = dom.playerNameInput ? dom.playerNameInput.value.trim() : '';
        if (!raw) {
          if (dom.nameSavedHint) {
            dom.nameSavedHint.style.color = '#a8324a';
            dom.nameSavedHint.textContent = 'Vui lòng nhập tên của bạn!';
          }
          if (dom.playerNameInput) dom.playerNameInput.focus();
          return;
        }
        AudioMgr.playPop();
        var saved = Storage.setPlayerName(raw);
        if (dom.playerNameDisplay) dom.playerNameDisplay.textContent = saved;
        if (dom.nameSavedHint) dom.nameSavedHint.textContent = '';
        if (dom.nameGateModal) dom.nameGateModal.classList.add('hidden');
        renderLeaderboard(dom.leaderboardList);
      });
    }
    if (dom.playerNameInput) {
      dom.playerNameInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && dom.saveNameBtn) dom.saveNameBtn.click();
      });
    }
    if (dom.startRaceBtn) {
      dom.startRaceBtn.addEventListener('click', function () {
        AudioMgr.unlock();
        AudioMgr.playPop();
        if (!Storage.hasPlayerName()) {
          renderStartScreen();
          return;
        }
        startEndlessRace();
      });
    }
    if (dom.backToStartBtn) {
      dom.backToStartBtn.addEventListener('click', function () {
        AudioMgr.unlock();
        AudioMgr.playPop();
        showScreen('start');
      });
    }

    if (dom.roundPills) dom.roundPills.querySelectorAll('.round-pill').forEach(function (pill) {
      pill.addEventListener('click', function () {
        AudioMgr.unlock();
        AudioMgr.playPop();
        var len = pill.getAttribute('data-len');
        settings = Storage.updateSettings({ roundLength: len });
        renderHome();
      });
    });

    // Play screen buttons
    dom.playBackBtn.addEventListener('click', function () {
      AudioMgr.playPop();
      showScreen(session && session.mode === 'endless_wave' ? 'start' : 'home');
    });
    dom.playPauseBtn.addEventListener('click', pauseGame);
    dom.hintDroneBtn.addEventListener('click', triggerHint);

    // Pause modal
    dom.pauseBgmBtn.addEventListener('click', function () { toggleSetting('bgmEnabled'); });
    dom.pauseSfxBtn.addEventListener('click', function () { toggleSetting('sfxEnabled'); });
    dom.pauseAccentBtn.addEventListener('click', function () { toggleSetting('voiceAccent'); });
    dom.resumeBtn.addEventListener('click', resumeGame);
    dom.restartFromPauseBtn.addEventListener('click', function () {
      AudioMgr.playPop();
      if (!session) return;
      if (session.mode === 'endless_wave') startEndlessRace();
      else startLesson(session.pack, session.lesson);
    });
    dom.exitToHomeBtn.addEventListener('click', function () {
      AudioMgr.playPop();
      showScreen(session && session.mode === 'endless_wave' ? 'start' : 'home');
    });

    // Summary modal
    dom.nextLessonBtn.addEventListener('click', function () {
      AudioMgr.playPop();
      if (!session) return;
      var next = findNextLesson(session.pack, session.lesson);
      if (next) startLesson(session.pack, next);
      else showScreen('home');
    });
    dom.replayBtn.addEventListener('click', function () {
      AudioMgr.playPop();
      if (!session) return;
      if (session.mode === 'endless_wave') startEndlessRace();
      else startLesson(session.pack, session.lesson);
    });
    dom.summaryHomeBtn.addEventListener('click', function () {
      AudioMgr.playPop();
      showScreen(session && session.mode === 'endless_wave' ? 'start' : 'home');
    });

    // CSV modal close button
    dom.closeCsvModalBtn.addEventListener('click', function () {
      AudioMgr.playPop();
      dom.csvModal.classList.add('hidden');
    });
    dom.csvFileInput.addEventListener('change', function (e) {
      if (e.target.files && e.target.files[0]) {
        handleCsvUpload(e.target.files[0]);
      }
    });

    // Keyboard shortcuts on desktop (1-6 choose hex, H hint, P/Esc pause)
    global.addEventListener('keydown', function (e) {
      if (!session || dom.playScreen.classList.contains('hidden')) return;
      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        if (session.status === 'playing') pauseGame();
        else if (session.status === 'paused') resumeGame();
        return;
      }
      if (session.status !== 'playing') return;
      if (e.key === 'h' || e.key === 'H') {
        triggerHint();
        return;
      }
      if (e.key >= '1' && e.key <= '6') {
        var idx = parseInt(e.key, 10) - 1;
        var btn = dom.hexGrid.querySelector('.hex-choice[data-idx="' + idx + '"]');
        if (btn && !btn.disabled) {
          if (session.mode === 'endless_wave') handleWaveChoice(idx, btn);
          else handleChoice(idx, btn);
        }
      }
    });

    global.addEventListener('resize', function () {
      if (fx) fx.resize();
    });
  }

  // ---------- INIT ----------
  function init() {
    cacheDom();

    // Apply primary image assets with automatic SVG fallbacks
    if (dom.startMascot) dom.startMascot.src = 'public/assets/images/home_pig.png';
    if (dom.homeMascot) Assets.applyImage(dom.homeMascot, 'robot_idle');
    Assets.applyImage(dom.robotMascot, 'robot_idle');
    Assets.applyImage(dom.droneHintImg, 'drone_star_hint');
    Assets.applyImage(dom.summaryArt, 'deco_trophy');

    // Start starfield & energy particle canvas
    fx = new Particles(dom.fxCanvas);
    fx.start();

    syncAudioButtons();
    bindEvents();
    showScreen('start');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
