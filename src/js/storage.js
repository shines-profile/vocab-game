/* ============================================================
 * SpaceToeic.Storage — Persistence in localStorage
 * Stores per-lesson stars, best score, accuracy, and settings.
 * ============================================================ */
(function (global) {
  'use strict';

  var STORAGE_KEY = 'space_toeic_save_v1';

  var DEFAULT_LEADERBOARD = [];

  var DEFAULT_SAVE = {
    settings: {
      bgmEnabled: true,
      sfxEnabled: true,
      voiceAccent: 'en-US', // 'en-US' | 'en-GB'
      autoSpeak: true,
      roundLength: '10', // '10' | '15' | 'all'
      selectedPackId: 'pack1',
      playerName: ''
    },
    leaderboard: [],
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
        leaderboard: Array.isArray(parsed.leaderboard)
          ? parsed.leaderboard.filter(function (row) { return !row || !row.isSeed; })
          : [],
        progress: Object.assign({}, parsed.progress || {}),
        totals: Object.assign({}, DEFAULT_SAVE.totals, parsed.totals || {})
      };
    } catch (e) {
      var fallback = safeClone(DEFAULT_SAVE);
      fallback.leaderboard = safeClone(DEFAULT_LEADERBOARD);
      return fallback;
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
      state.leaderboard = safeClone(DEFAULT_LEADERBOARD);
      save(state);
    },
    hasPlayerName: function () {
      var n = state.settings && state.settings.playerName;
      return Boolean(String(n || '').trim());
    },
    getPlayerName: function () {
      return String((state.settings && state.settings.playerName) || '').trim();
    },
    setPlayerName: function (name) {
      var cleaned = String(name || '').trim().slice(0, 20);
      if (!cleaned) return '';
      state.settings = Object.assign({}, state.settings, { playerName: cleaned });
      save(state);
      return cleaned;
    },
    getLeaderboard: function () {
      var raw = Array.isArray(state.leaderboard)
        ? state.leaderboard.filter(function (row) { return row && !row.isSeed && String(row.name || '').trim(); })
        : [];
      // Deduplicate by name (case-insensitive), keeping each player's best score
      var byName = {};
      for (var i = 0; i < raw.length; i++) {
        var row = raw[i];
        var key = String(row.name).trim().toLowerCase();
        var prev = byName[key];
        if (!prev || (row.score || 0) > (prev.score || 0) ||
            ((row.score || 0) === (prev.score || 0) && (row.correct || 0) > (prev.correct || 0))) {
          byName[key] = Object.assign({}, row, { name: String(row.name).trim() });
        }
      }
      var list = Object.keys(byName).map(function (k) { return byName[k]; });
      list.sort(function (a, b) {
        if ((b.score || 0) !== (a.score || 0)) return (b.score || 0) - (a.score || 0);
        return (b.correct || 0) - (a.correct || 0);
      });
      return list;
    },
    addLeaderboardEntry: function (entry) {
      var name = String(entry.name || this.getPlayerName() || 'Người chơi').trim().slice(0, 20);
      var key = name.toLowerCase();
      var score = Math.max(0, Number(entry.score) || 0);
      var correct = Math.max(0, Number(entry.correct) || 0);
      var list = this.getLeaderboard().map(function (row) {
        var copy = Object.assign({}, row);
        delete copy.isCurrent;
        return copy;
      });

      var found = -1;
      for (var i = 0; i < list.length; i++) {
        if (String(list[i].name).trim().toLowerCase() === key) { found = i; break; }
      }

      var item;
      if (found >= 0) {
        var existing = list[found];
        item = Object.assign({}, existing, {
          name: name,
          score: Math.max(existing.score || 0, score),
          correct: Math.max(existing.correct || 0, correct),
          createdAt: Date.now(),
          isCurrent: true
        });
        list[found] = item;
      } else {
        item = {
          id: 'p-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
          name: name,
          score: score,
          correct: correct,
          createdAt: Date.now(),
          isCurrent: true
        };
        list.push(item);
      }

      list.sort(function (a, b) {
        if ((b.score || 0) !== (a.score || 0)) return (b.score || 0) - (a.score || 0);
        return (b.correct || 0) - (a.correct || 0);
      });
      state.leaderboard = list.slice(0, 20);
      save(state);

      var rank = -1;
      for (var j = 0; j < state.leaderboard.length; j++) {
        if (String(state.leaderboard[j].name).trim().toLowerCase() === key) { rank = j + 1; break; }
      }
      return { rank: rank, entry: item, leaderboard: state.leaderboard };
    }
  };

  global.SpaceToeic = global.SpaceToeic || {};
  global.SpaceToeic.Storage = Storage;
})(window);
