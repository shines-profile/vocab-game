/* ============================================================
 * SpaceToeic.Assets — Asset Registry & Automatic SVG Fallbacks
 * Uses real PNG/SVG files in public/assets/ and falls back
 * gracefully to crisp inline SVG data URIs if any file is absent.
 * ============================================================ */
(function (global) {
  'use strict';

  function svgDataUri(svg) {
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.trim());
  }

  var FALLBACK_SVGS = {
    robot_idle: svgDataUri(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 200">' +
      '<ellipse cx="90" cy="182" rx="34" ry="12" fill="#22d3ee" opacity="0.45"/>' +
      '<line x1="90" y1="34" x2="90" y2="18" stroke="#38bdf8" stroke-width="5"/>' +
      '<polygon points="90,2 95,13 107,14 98,22 101,34 90,27 79,34 82,22 73,14 85,13" fill="#facc15" stroke="#b45309" stroke-width="2"/>' +
      '<rect x="44" y="42" width="92" height="72" rx="32" fill="#f8fafc" stroke="#0c1d46" stroke-width="6"/>' +
      '<rect x="58" y="56" width="64" height="44" rx="16" fill="#07122c"/>' +
      '<path d="M68 78 Q76 66 84 78 M96 78 Q104 66 112 78" fill="none" stroke="#67f3ff" stroke-width="5" stroke-linecap="round"/>' +
      '<rect x="62" y="116" width="56" height="48" rx="22" fill="#f8fafc" stroke="#0c1d46" stroke-width="6"/>' +
      '<circle cx="90" cy="140" r="10" fill="#0ea5e9"/>' +
      '<polygon points="90,132 92.5,137 98,137.8 94,141.5 95,147 90,144 85,147 86,141.5 82,137.8 87.5,137" fill="#facc15"/>' +
      '<circle cx="38" cy="78" r="11" fill="#0ea5e9" stroke="#0c1d46" stroke-width="4"/>' +
      '<circle cx="142" cy="78" r="11" fill="#0ea5e9" stroke="#0c1d46" stroke-width="4"/>' +
      '</svg>'
    ),
    robot_win: svgDataUri(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 200">' +
      '<circle cx="30" cy="36" r="8" fill="#facc15"/><circle cx="150" cy="30" r="7" fill="#67f3ff"/>' +
      '<line x1="90" y1="34" x2="90" y2="18" stroke="#38bdf8" stroke-width="5"/>' +
      '<polygon points="90,2 95,13 107,14 98,22 101,34 90,27 79,34 82,22 73,14 85,13" fill="#fde047" stroke="#b45309" stroke-width="2"/>' +
      '<rect x="44" y="42" width="92" height="72" rx="32" fill="#f8fafc" stroke="#0c1d46" stroke-width="6"/>' +
      '<rect x="58" y="56" width="64" height="44" rx="16" fill="#07122c"/>' +
      '<path d="M68 74 Q76 62 84 74 M96 74 Q104 62 112 74" fill="none" stroke="#67f3ff" stroke-width="5" stroke-linecap="round"/>' +
      '<path d="M80 86 Q90 98 100 86" fill="#fb7185"/>' +
      '<rect x="62" y="116" width="56" height="48" rx="22" fill="#f8fafc" stroke="#0c1d46" stroke-width="6"/>' +
      '<circle cx="90" cy="140" r="10" fill="#22c55e"/>' +
      '<polygon points="90,132 92.5,137 98,137.8 94,141.5 95,147 90,144 85,147 86,141.5 82,137.8 87.5,137" fill="#facc15"/>' +
      '<path d="M62 126 L32 96 M118 126 L148 96" stroke="#f8fafc" stroke-width="14" stroke-linecap="round"/>' +
      '</svg>'
    ),
    robot_sad: svgDataUri(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 200">' +
      '<text x="134" y="44" font-size="38" font-weight="900" fill="#38bdf8">?</text>' +
      '<line x1="90" y1="34" x2="90" y2="18" stroke="#38bdf8" stroke-width="5"/>' +
      '<polygon points="90,4 94,13 104,14 96,21 98,31 90,25 82,31 84,21 76,14 86,13" fill="#facc15" stroke="#b45309" stroke-width="2"/>' +
      '<rect x="44" y="44" width="92" height="72" rx="32" fill="#f8fafc" stroke="#0c1d46" stroke-width="6"/>' +
      '<rect x="58" y="58" width="64" height="44" rx="16" fill="#07122c"/>' +
      '<path d="M68 78 Q76 88 84 78 M96 78 Q104 88 112 78" fill="none" stroke="#67f3ff" stroke-width="5" stroke-linecap="round"/>' +
      '<rect x="62" y="118" width="56" height="48" rx="22" fill="#f8fafc" stroke="#0c1d46" stroke-width="6"/>' +
      '<circle cx="90" cy="142" r="10" fill="#0ea5e9"/>' +
      '</svg>'
    ),
    drone_star_hint: svgDataUri(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">' +
      '<ellipse cx="60" cy="88" rx="44" ry="12" fill="none" stroke="#22d3ee" stroke-width="5"/>' +
      '<ellipse cx="22" cy="46" rx="16" ry="6" fill="#67f3ff" opacity="0.85"/>' +
      '<ellipse cx="98" cy="46" rx="16" ry="6" fill="#67f3ff" opacity="0.85"/>' +
      '<polygon points="60,16 71,40 97,44 78,62 82,88 60,75 38,88 42,62 23,44 49,40" fill="#facc15" stroke="#b45309" stroke-width="3" stroke-linejoin="round"/>' +
      '<circle cx="51" cy="54" r="4.5" fill="#0c1d46"/><circle cx="69" cy="54" r="4.5" fill="#0c1d46"/>' +
      '<path d="M54 64 Q60 70 66 64" fill="none" stroke="#0c1d46" stroke-width="3" stroke-linecap="round"/>' +
      '</svg>'
    ),
    deco_trophy: svgDataUri(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">' +
      '<path d="M24 18 H72 V42 C72 58 60 66 48 66 C36 66 24 58 24 42 Z" fill="#facc15" stroke="#92400e" stroke-width="4"/>' +
      '<rect x="42" y="66" width="12" height="14" fill="#f59e0b"/><rect x="30" y="78" width="36" height="8" rx="3" fill="#b45309"/>' +
      '</svg>'
    ),
    deco_rocket: svgDataUri(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
      '<path d="M32 6 C42 16 44 30 42 44 H22 C20 30 22 16 32 6 Z" fill="#f8fafc" stroke="#0c1d46" stroke-width="3"/>' +
      '<circle cx="32" cy="26" r="6" fill="#38bdf8" stroke="#0c1d46" stroke-width="2.5"/>' +
      '<polygon points="26,44 38,44 32,58" fill="#f97316"/>' +
      '</svg>'
    ),
    deco_portal: svgDataUri(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">' +
      '<circle cx="60" cy="56" r="38" fill="#0ea5e9" stroke="#67f3ff" stroke-width="6"/>' +
      '<ellipse cx="60" cy="96" rx="46" ry="12" fill="#1e3a8a" stroke="#67f3ff" stroke-width="3"/>' +
      '</svg>'
    )
  };

  var PATHS = {
    // Backgrounds
    bg_space_sky: 'public/assets/images/cozy_bg_meadow.jpg',
    bg_planets_far: 'public/assets/images/cozy_bg_meadow.jpg',
    bg_lunar_ground: 'public/assets/images/cozy_bg_meadow.jpg',
    // Mascots (Piggy chef!)
    robot_idle: 'public/assets/images/cozy_pig_idle.png',
    robot_win: 'public/assets/images/cozy_pig_win.png',
    robot_sad: 'public/assets/images/cozy_pig_idle.png',
    drone_star_hint: 'public/assets/images/cozy_icon_star.png',
    // Props
    deco_portal: 'public/assets/images/cozy_pig_win.png',
    deco_trophy: 'public/assets/images/cozy_icon_star.png',
    deco_rocket: 'public/assets/images/cozy_pig_win.png',
    // Cookie button & Banner textures
    hex_button_normal: 'public/assets/images/cozy_cookie_btn.png',
    hex_button_correct: 'public/assets/images/cozy_cookie_btn.png',
    hex_button_wrong: 'public/assets/images/cozy_cookie_btn.png',
    badge_vietnamese_word: 'public/assets/images/cozy_banner_word.png',
    hud_star_counter: 'public/assets/images/cozy_icon_star.png',
    hud_shield_lives: 'public/assets/images/cozy_icon_heart.png',
    hud_timer_capsule: 'public/assets/images/cozy_banner_word.png',
    // Cozy Icons
    icon_back_space: 'public/assets/images/cozy_icon_back.png',
    icon_pause_space: 'public/assets/images/cozy_icon_pause.png',
    icon_speaker_space: 'public/assets/images/cozy_icon_speaker.png',
    icon_star: 'public/assets/images/cozy_icon_star.png',
    icon_shield: 'public/assets/images/cozy_icon_heart.png'
  };

  function bindFallback(imgEl, key) {
    if (!imgEl || !FALLBACK_SVGS[key]) return;
    imgEl.addEventListener('error', function onErr() {
      imgEl.removeEventListener('error', onErr);
      imgEl.src = FALLBACK_SVGS[key];
    });
  }

  function applyImage(imgEl, key) {
    if (!imgEl) return;
    bindFallback(imgEl, key);
    imgEl.src = PATHS[key] || FALLBACK_SVGS[key] || '';
  }

  global.SpaceToeic = global.SpaceToeic || {};
  global.SpaceToeic.Assets = {
    PATHS: PATHS,
    FALLBACK_SVGS: FALLBACK_SVGS,
    bindFallback: bindFallback,
    applyImage: applyImage
  };
})(window);
