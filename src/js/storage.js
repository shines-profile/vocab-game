/* ============================================================
 * SpaceToeic.Storage — Persistence in localStorage
 * Stores per-lesson stars, best score, accuracy, and settings.
 * ============================================================ */
(function (global) {
  'use strict';

  var STORAGE_KEY = 'space_toeic_save_v1';

  var DEFAULT_SAVE = {
    settings: {
      bgmEnabled: true,
      sfxEnabled: true,
      voiceAccent: 'en-US', // 'en-US' | 'en-GB'
      autoSpeak: true,
      roundLength: '10', // '10' | '15' | 'all'
      selectedPackId: 'pack1'
    },
    progress: {
      // [lessonId]: { bestScore, bestStars, bestAccuracy, plays, bestTimeLeft }
    },
    totals: {
      totalStarsEarned: 0,
      totalCorrect: 0,
      totalAnswered: 0,
      bestStreak: 0
    }
  };

  function safeClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function load() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return safeClone(DEFAULT_SAVE);
      var parsed = JSON.parse(raw);
      return {
        settings: Object.assign({}, DEFAULT_SAVE.settings, parsed.settings || {}),
        progress: Object.assign({}, parsed.progress || {}),
        totals: Object.assign({}, DEFAULT_SAVE.totals, parsed.totals || {})
      };
    } catch (e) {
      return safeClone(DEFAULT_SAVE);
    }
  }

  function save(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {
      // Ignore quota or privacy mode errors
    }
  }

  var state = load();

  var Storage = {
    getSettings: function () {
      return state.settings;
    },
    updateSettings: function (patch) {
      state.settings = Object.assign({}, state.settings, patch);
      save(state);
      return state.settings;
    },
    getLessonProgress: function (lessonId) {
      return state.progress[lessonId] || {
        bestScore: 0,
        bestStars: 0,
        bestAccuracy: 0,
        plays: 0,
        bestTimeLeft: 0
      };
    },
    getPackSummary: function (pack) {
      var stars = 0;
      var maxStars = pack.lessons.length * 3;
      var cleared = 0;
      var bestTotal = 0;
      for (var i = 0; i < pack.lessons.length; i++) {
        var p = this.getLessonProgress(pack.lessons[i].id);
        stars += p.bestStars;
        bestTotal += p.bestScore;
        if (p.bestStars > 0) cleared++;
      }
      return { stars: stars, maxStars: maxStars, cleared: cleared, bestTotal: bestTotal };
    },
    getTotals: function () {
      var totalBestStars = 0;
      var keys = Object.keys(state.progress);
      for (var i = 0; i < keys.length; i++) {
        totalBestStars += (state.progress[keys[i]].bestStars || 0);
      }
      return Object.assign({}, state.totals, { totalBestStars: totalBestStars });
    },
    recordRound: function (lessonId, result) {
      var prev = this.getLessonProgress(lessonId);
      var newBestStars = Math.max(prev.bestStars, result.stars);
      var starDelta = newBestStars - prev.bestStars;

      state.progress[lessonId] = {
        bestScore: Math.max(prev.bestScore, result.score),
        bestStars: newBestStars,
        bestAccuracy: Math.max(prev.bestAccuracy, result.accuracy),
        plays: prev.plays + 1,
        bestTimeLeft: result.completed
          ? Math.max(prev.bestTimeLeft, result.timeLeft)
          : prev.bestTimeLeft
      };

      state.totals.totalStarsEarned += Math.max(0, result.stars);
      state.totals.totalCorrect += result.correctCount;
      state.totals.totalAnswered += result.answeredCount;
      state.totals.bestStreak = Math.max(state.totals.bestStreak, result.maxStreak);

      save(state);
      return {
        isNewBestScore: result.score > prev.bestScore,
        starDelta: starDelta,
        progress: state.progress[lessonId]
      };
    },
    resetProgress: function () {
      var keepSettings = safeClone(state.settings);
      state = safeClone(DEFAULT_SAVE);
      state.settings = keepSettings;
      save(state);
    }
  };

  global.SpaceToeic = global.SpaceToeic || {};
  global.SpaceToeic.Storage = Storage;
})(window);
