/* ============================================================
 * SpaceToeic.Audio — MP3 Loader + Web Audio API Synth Fallback
 * Supports SpeechSynthesis (en-US / en-GB) for English audio.
 * ============================================================ */
(function (global) {
  'use strict';

  var AUDIO_BASE = 'public/assets/audio/';
  var AUDIO_FILES = {
    bgm: 'bgm_space_adventure.mp3',
    correct: 'sfx_laser_correct.mp3',
    wrong: 'sfx_error_buzz.mp3',
    pop: 'sfx_pop_button.mp3',
    victory: 'sfx_victory.mp3',
    gameover: 'sfx_gameover.mp3'
  };

  var ctx = null;
  var bgmEnabled = true;
  var sfxEnabled = true;
  var voiceAccent = 'en-US';
  var unlocked = false;

  // MP3 element cache (only used if real MP3 exists on disk/server)
  var mp3Availability = {};
  var mp3Elements = {};

  // Synth BGM timer state
  var bgmTimer = null;
  var bgmStep = 0;
  var bgmPlaying = false;

  function ensureContext() {
    if (!ctx) {
      var AC = global.AudioContext || global.webkitAudioContext;
      if (AC) {
        try {
          ctx = new AC();
        } catch (e) {
          ctx = null;
        }
      }
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(function () {});
    }
    return ctx;
  }

  function tryPlayMp3(key, loop, volume, synthFallback) {
    if (mp3Availability[key] === false) {
      if (synthFallback) synthFallback();
      return;
    }
    var el = mp3Elements[key];
    if (!el) {
      try {
        el = new global.Audio(AUDIO_BASE + AUDIO_FILES[key]);
        el.loop = !!loop;
        el.volume = volume == null ? 0.5 : volume;
        el.preload = 'auto';
        el.addEventListener('error', function () {
          mp3Availability[key] = false;
          if (loop && bgmEnabled && unlocked) startSynthBgm();
        });
        el.addEventListener('canplaythrough', function () {
          mp3Availability[key] = true;
        });
        mp3Elements[key] = el;
      } catch (e) {
        mp3Availability[key] = false;
        if (synthFallback) synthFallback();
        return;
      }
    }
    if (mp3Availability[key] === true) {
      try {
        el.currentTime = 0;
        var p = el.play();
        if (p && p.catch) {
          p.catch(function () {
            mp3Availability[key] = false;
            if (synthFallback) synthFallback();
          });
        }
        return;
      } catch (e) {
        mp3Availability[key] = false;
      }
    }
    // Use synth immediately while probing (if MP3 loads later, next trigger uses it)
    if (synthFallback) synthFallback();
  }

  function stopMp3Bgm() {
    var el = mp3Elements.bgm;
    if (el) {
      try {
        el.pause();
      } catch (e) {}
    }
  }

  function playTone(freq, duration, type, volume, endFreq, delay) {
    var c = ensureContext();
    if (!c) return;
    var now = c.currentTime + (delay || 0);
    var osc = c.createOscillator();
    var gain = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq && endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume || 0.14, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  // Dreamy cosmic arpeggio (Am - F - C - G synthwave/space adventure vibe)
  var BGM_NOTES = [
    220.0, 261.63, 329.63, 440.0, 329.63, 261.63, 329.63, 392.0,
    174.61, 220.0, 261.63, 349.23, 261.63, 220.0, 293.66, 349.23,
    196.0, 246.94, 293.66, 392.0, 293.66, 246.94, 329.63, 392.0,
    164.81, 196.0, 246.94, 329.63, 261.63, 246.94, 220.0, 196.0
  ];
  var BASS_NOTES = [
    110.0, 110.0, 110.0, 110.0, 110.0, 110.0, 110.0, 110.0,
    87.31, 87.31, 87.31, 87.31, 87.31, 87.31, 87.31, 87.31,
    98.0, 98.0, 98.0, 98.0, 98.0, 98.0, 98.0, 98.0,
    82.41, 82.41, 82.41, 82.41, 82.41, 82.41, 82.41, 82.41
  ];

  function startSynthBgm() {
    if (bgmTimer || !bgmEnabled) return;
    bgmPlaying = true;
    bgmTimer = global.setInterval(function () {
      if (!bgmEnabled || !bgmPlaying) return;
      var c = ensureContext();
      if (!c || c.state !== 'running') return;
      var idx = bgmStep % BGM_NOTES.length;
      playTone(BGM_NOTES[idx], 0.34, 'triangle', 0.028, null, 0);
      if (idx % 4 === 0) {
        playTone(BASS_NOTES[idx], 0.72, 'sine', 0.045, null, 0);
      }
      if (idx % 8 === 0) {
        playTone(BGM_NOTES[idx] * 2, 0.55, 'sine', 0.014, null, 0.05);
      }
      bgmStep++;
    }, 280);
  }

  function stopSynthBgm() {
    bgmPlaying = false;
    if (bgmTimer) {
      global.clearInterval(bgmTimer);
      bgmTimer = null;
    }
  }

  // Rank English voices to prefer natural/neural voices over legacy robotic ones
  function pickVoice(accent) {
    if (!global.speechSynthesis) return null;
    var voices = global.speechSynthesis.getVoices() || [];
    if (!voices.length) return null;
    var target = (accent || voiceAccent || 'en-US').toLowerCase();
    var prefix = target.slice(0, 2);

    var candidates = voices.filter(function (v) {
      return v.lang && v.lang.toLowerCase().indexOf(prefix) === 0;
    });
    if (!candidates.length) return null;

    var PREFERRED = ['natural', 'neural', 'online', 'google us english', 'google uk english', 'samantha', 'aria', 'jenny', 'libby', 'sonia', 'ava', 'emma', 'daniel'];

    function score(v) {
      var s = 0;
      var lang = (v.lang || '').toLowerCase();
      var name = (v.name || '').toLowerCase();
      if (lang === target) s += 50;
      for (var i = 0; i < PREFERRED.length; i++) {
        if (name.indexOf(PREFERRED[i]) !== -1) {
          s += (30 - i);
          break;
        }
      }
      if (name.indexOf('google') !== -1) s += 12;
      if (name.indexOf('david') !== -1 || name.indexOf('zira') !== -1 || name.indexOf('mark') !== -1) s -= 8;
      return s;
    }

    candidates.sort(function (a, b) { return score(b) - score(a); });
    return candidates[0];
  }

  var AudioManager = {
    configure: function (opts) {
      if (typeof opts.bgmEnabled === 'boolean') bgmEnabled = opts.bgmEnabled;
      if (typeof opts.sfxEnabled === 'boolean') sfxEnabled = opts.sfxEnabled;
      if (opts.voiceAccent) voiceAccent = opts.voiceAccent;
      if (!bgmEnabled) {
        this.stopBgm();
      } else if (unlocked) {
        this.startBgm();
      }
    },
    unlock: function () {
      unlocked = true;
      ensureContext();
      if (bgmEnabled) this.startBgm();
    },
    startBgm: function () {
      if (!bgmEnabled) return;
      tryPlayMp3('bgm', true, 0.3, function () {
        startSynthBgm();
      });
    },
    stopBgm: function () {
      stopMp3Bgm();
      stopSynthBgm();
    },
    playPop: function () {
      if (!sfxEnabled) return;
      tryPlayMp3('pop', false, 0.45, function () {
        playTone(540, 0.08, 'sine', 0.11, 780, 0);
      });
    },
    playCorrect: function () {
      if (!sfxEnabled) return;
      tryPlayMp3('correct', false, 0.6, function () {
        // Crisp sci-fi laser chime + ascending triad
        playTone(620, 0.12, 'triangle', 0.13, 1240, 0);
        playTone(523.25, 0.16, 'sine', 0.14, 523.25, 0.06);
        playTone(659.25, 0.18, 'sine', 0.14, 659.25, 0.13);
        playTone(783.99, 0.28, 'sine', 0.16, 1046.5, 0.20);
      });
    },
    playWrong: function () {
      if (!sfxEnabled) return;
      tryPlayMp3('wrong', false, 0.55, function () {
        // Soft space shield alert buzz
        playTone(210, 0.18, 'sawtooth', 0.09, 130, 0);
        playTone(165, 0.24, 'square', 0.06, 110, 0.10);
      });
    },
    playHint: function () {
      if (!sfxEnabled) return;
      playTone(880, 0.12, 'sine', 0.11, 1320, 0);
      playTone(1174.66, 0.22, 'triangle', 0.10, 1567.98, 0.09);
    },
    playVictory: function () {
      if (!sfxEnabled) return;
      tryPlayMp3('victory', false, 0.65, function () {
        var notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
        notes.forEach(function (n, idx) {
          playTone(n, 0.28 + (idx === 4 ? 0.26 : 0), 'triangle', 0.14, n * 1.01, idx * 0.095);
        });
      });
    },
    playGameOver: function () {
      if (!sfxEnabled) return;
      tryPlayMp3('gameover', false, 0.6, function () {
        var notes = [392.0, 349.23, 311.13, 261.63];
        notes.forEach(function (n, idx) {
          playTone(n, 0.30, 'sawtooth', 0.075, n * 0.94, idx * 0.14);
        });
      });
    },
    speak: function (text, opts) {
      if (!text || !global.speechSynthesis) return false;
      try {
        global.speechSynthesis.cancel();
        var utter = new global.SpeechSynthesisUtterance(text);
        var accent = (opts && opts.accent) || voiceAccent || 'en-US';
        utter.lang = accent;
        utter.rate = (opts && opts.rate) || 0.92;
        utter.pitch = 1.0;
        utter.volume = 1.0;
        var voice = pickVoice(accent);
        if (voice) utter.voice = voice;
        global.speechSynthesis.speak(utter);
        return true;
      } catch (e) {
        return false;
      }
    }
  };

  // Preload voices list when browser exposes them
  if (global.speechSynthesis && typeof global.speechSynthesis.getVoices === 'function') {
    global.speechSynthesis.getVoices();
    if (global.speechSynthesis.onvoiceschanged !== undefined) {
      global.speechSynthesis.onvoiceschanged = function () {
        global.speechSynthesis.getVoices();
      };
    }
  }

  global.SpaceToeic = global.SpaceToeic || {};
  global.SpaceToeic.Audio = AudioManager;
})(window);
