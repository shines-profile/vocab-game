/* ============================================================
 * SpaceToeic.GameEngine — Core TOEIC Quiz Logic
 * Builds 6-choice rounds (1 correct + 5 distractors from same
 * Lesson, falling back to same pack, then global pool).
 * ============================================================ */
(function (global) {
  'use strict';

  function shuffle(list) {
    var arr = list.slice();
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function collectPackPool(pack) {
    var pool = [];
    for (var i = 0; i < pack.lessons.length; i++) {
      pool = pool.concat(pack.lessons[i].words);
    }
    return pool;
  }

  function collectAllPool(allPacks) {
    var pool = [];
    for (var i = 0; i < allPacks.length; i++) {
      pool = pool.concat(collectPackPool(allPacks[i]));
    }
    return pool;
  }

  function pickDistractors(target, lessonWords, packPool, globalPool, count) {
    var chosen = [];
    var usedWords = {};
    usedWords[target.word.toLowerCase()] = true;

    function tryAddFrom(pool) {
      var shuffled = shuffle(pool);
      for (var i = 0; i < shuffled.length && chosen.length < count; i++) {
        var candidate = shuffled[i];
        var key = candidate.word.toLowerCase();
        if (usedWords[key]) continue;
        // Avoid identical Vietnamese meaning too
        if (candidate.meaning.toLowerCase() === target.meaning.toLowerCase()) continue;
        usedWords[key] = true;
        chosen.push(candidate);
      }
    }

    // 1. Prioritize same Lesson
    tryAddFrom(lessonWords);
    // 2. Fall back to same Pack
    if (chosen.length < count) tryAddFrom(packPool);
    // 3. Final safety fallback to all packs
    if (chosen.length < count) tryAddFrom(globalPool);

    return chosen;
  }

  function createSession(options) {
    var pack = options.pack;
    var lesson = options.lesson;
    var allPacks = options.allPacks || [pack];
    var roundLength = options.roundLength || '10';

    var lessonWords = lesson.words.slice();
    var shuffledTargets = shuffle(lessonWords);
    var totalQuestions = lessonWords.length;

    if (roundLength === '10') {
      totalQuestions = Math.min(10, shuffledTargets.length);
    } else if (roundLength === '15') {
      totalQuestions = Math.min(15, shuffledTargets.length);
    }

    var targets = shuffledTargets.slice(0, totalQuestions);
    var packPool = collectPackPool(pack);
    var globalPool = collectAllPool(allPacks);

    var questions = targets.map(function (target, idx) {
      var distractors = pickDistractors(target, lessonWords, packPool, globalPool, 5);
      var choices = shuffle([target].concat(distractors)).map(function (item) {
        return {
          id: item.id,
          word: item.word,
          isCorrect: item.word.toLowerCase() === target.word.toLowerCase(),
          eliminated: false
        };
      });
      return {
        index: idx,
        target: target,
        choices: choices,
        status: 'pending', // 'pending' | 'correct' | 'wrong'
        attempts: 0,
        hintUsed: false
      };
    });

    // Timer matches spec: 95s (1:35) for 10 questions, scaled for larger rounds
    var durationSeconds = totalQuestions <= 10
      ? 95
      : Math.min(300, Math.round(totalQuestions * 9.5));

    return {
      pack: pack,
      lesson: lesson,
      questions: questions,
      currentIndex: 0,
      score: 0,
      lives: 3,
      maxLives: 3,
      streak: 0,
      maxStreak: 0,
      correctCount: 0,
      wrongCount: 0,
      hintsLeft: 3,
      maxHints: 3,
      hintCooldown: 0,
      timeLeft: durationSeconds,
      durationSeconds: durationSeconds,
      status: 'playing', // 'playing' | 'paused' | 'victory' | 'gameover_lives' | 'gameover_time'
      encountered: [] // list of { wordObj, result: 'correct' | 'wrong' | 'missed', attempts }
    };
  }

  function calcStars(session) {
    if (session.status !== 'victory') {
      if (session.correctCount >= Math.ceil(session.questions.length * 0.5)) return 1;
      return 0;
    }
    var acc = session.questions.length > 0
      ? Math.round((session.correctCount / session.questions.length) * 100)
      : 0;
    if (acc >= 90 && session.lives >= 2) return 3;
    if (acc >= 70) return 2;
    return 1;
  }

  function finalizeSummary(session) {
    // Ensure any unreached/unanswered questions are noted if helpful, or keep encountered
    var seen = {};
    session.encountered.forEach(function (e) { seen[e.wordObj.id] = true; });
    var list = session.encountered.slice();
    // Append current unanswered word if ended mid-question
    var cur = session.questions[session.currentIndex];
    if (cur && !seen[cur.target.id] && session.status !== 'victory') {
      list.push({ wordObj: cur.target, result: 'missed', attempts: cur.attempts });
    }

    var total = session.questions.length;
    var answered = session.correctCount + session.wrongCount;
    var accuracy = answered > 0 ? Math.round((session.correctCount / answered) * 100) : 0;
    var stars = calcStars(session);

    return {
      completed: session.status === 'victory',
      endReason: session.status,
      score: session.score,
      stars: stars,
      accuracy: accuracy,
      totalQuestions: total,
      answeredCount: answered,
      correctCount: session.correctCount,
      wrongCount: session.wrongCount,
      maxStreak: session.maxStreak,
      timeLeft: session.timeLeft,
      durationSeconds: session.durationSeconds,
      encountered: list
    };
  }

  function buildWave(session) {
    var pool = session.pool;
    var batchSize = 3;
    var targets = [];
    var usedWords = {};

    // Refill deck if fewer than batchSize words remain
    if (session.deck.length < batchSize) {
      session.deck = shuffle(pool);
    }

    while (targets.length < batchSize && session.deck.length > 0) {
      var candidate = session.deck.pop();
      var key = candidate.word.toLowerCase();
      if (usedWords[key]) continue;
      // Avoid duplicate meanings inside the same wave
      var dupMeaning = targets.some(function (t) {
        return t.meaning.toLowerCase() === candidate.meaning.toLowerCase();
      });
      if (dupMeaning) continue;
      usedWords[key] = true;
      targets.push(candidate);
    }

    // Pick 3 distractors so total choices = 6
    var distractors = [];
    var shuffledPool = shuffle(pool);
    for (var i = 0; i < shuffledPool.length && distractors.length < (6 - targets.length); i++) {
      var d = shuffledPool[i];
      var dKey = d.word.toLowerCase();
      if (usedWords[dKey]) continue;
      usedWords[dKey] = true;
      distractors.push(d);
    }

    var choices = shuffle(targets.concat(distractors)).map(function (item) {
      var targetIdx = -1;
      for (var t = 0; t < targets.length; t++) {
        if (targets[t].word.toLowerCase() === item.word.toLowerCase()) {
          targetIdx = t;
          break;
        }
      }
      return {
        id: item.id,
        word: item.word,
        targetIdx: targetIdx, // 0, 1, 2 if matches a meaning in this wave; -1 if distractor
        eliminated: false,
        matched: false
      };
    });

    var meanings = targets.map(function (target, idx) {
      return {
        idx: idx,
        target: target,
        matched: false,
        attempts: 0
      };
    });

    session.wave += 1;
    session.currentWave = {
      number: session.wave,
      meanings: meanings,
      choices: choices,
      activeMeaningIdx: 0,
      matchedCount: 0
    };
    return session.currentWave;
  }

  function createWaveSession(options) {
    var allPacks = options.allPacks || [];
    var pool = collectAllPool(allPacks);
    if (pool.length === 0 && options.pack) {
      pool = collectPackPool(options.pack);
    }
    var session = {
      mode: 'endless_wave',
      pool: pool,
      deck: shuffle(pool),
      wave: 0,
      currentWave: null,
      score: 0,
      lives: 3,
      maxLives: 3,
      streak: 0,
      maxStreak: 0,
      correctCount: 0,
      wrongCount: 0,
      hintsLeft: 3,
      maxHints: 3,
      hintCooldown: 0,
      status: 'playing', // 'playing' | 'paused' | 'gameover_lives'
      encountered: []
    };
    buildWave(session);
    return session;
  }

  global.SpaceToeic = global.SpaceToeic || {};
  global.SpaceToeic.GameEngine = {
    createSession: createSession,
    createWaveSession: createWaveSession,
    buildWave: buildWave,
    finalizeSummary: finalizeSummary,
    shuffle: shuffle
  };
})(window);
