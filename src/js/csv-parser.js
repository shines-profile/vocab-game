/* ============================================================
 * SpaceToeic.CsvParser — In-browser CSV parser & normalizer
 * Allows live importing of replacement chamtoeic CSV files.
 * ============================================================ */
(function (global) {
  'use strict';

  function parseCsvText(text) {
    // Strip UTF-8 BOM if present
    var clean = text.replace(/^\uFEFF/, '');
    var rows = [];
    var row = [];
    var field = '';
    var inQuotes = false;

    for (var i = 0; i < clean.length; i++) {
      var ch = clean[i];
      var next = clean[i + 1];

      if (inQuotes) {
        if (ch === '"' && next === '"') {
          field += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          field += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === ',') {
          row.push(field);
          field = '';
        } else if (ch === '\r' && next === '\n') {
          row.push(field);
          rows.push(row);
          row = [];
          field = '';
          i++;
        } else if (ch === '\n' || ch === '\r') {
          row.push(field);
          rows.push(row);
          row = [];
          field = '';
        } else {
          field += ch;
        }
      }
    }

    if (field.length > 0 || row.length > 0) {
      row.push(field);
      rows.push(row);
    }

    if (rows.length < 2) return [];
    var headers = rows[0].map(function (h) { return h.trim(); });
    var records = [];
    for (var r = 1; r < rows.length; r++) {
      var cells = rows[r];
      if (cells.length === 1 && !cells[0].trim()) continue;
      var obj = {};
      for (var c = 0; c < headers.length; c++) {
        obj[headers[c]] = (cells[c] || '').replace(/\s+/g, ' ').trim();
      }
      records.push(obj);
    }
    return records;
  }

  function cleanPos(val) {
    var t = (val || '').trim();
    if (t === 'r' || t === '(r)') return '';
    return t;
  }

  function normalizePackFromCsv(csvText, meta) {
    var records = parseCsvText(csvText);
    var map = {};
    var dropped = 0;

    for (var i = 0; i < records.length; i++) {
      var rec = records[i];
      var lessonRaw = rec['Lesson'] || 'Lesson 01';
      var word = rec['Từ vựng'] || '';
      var meaning = rec['Nghĩa tiếng Việt'] || '';

      if (!word || !meaning) {
        dropped++;
        continue;
      }

      var title = lessonRaw.replace(/\s*\(\d+\)\s*$/, '').trim() || 'Lesson 01';
      var m = title.match(/(\d+)/);
      var order = m ? parseInt(m[1], 10) : 999;

      if (!map[title]) {
        map[title] = {
          id: meta.id + '_' + title.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
          title: title,
          order: order,
          seen: {},
          words: []
        };
      }

      var key = word.toLowerCase();
      if (map[title].seen[key]) continue;
      map[title].seen[key] = true;

      map[title].words.push({
        id: meta.id + '_' + order + '_' + (map[title].words.length + 1),
        word: word,
        ipa: rec['Phiên âm'] || '',
        pos: cleanPos(rec['Loại từ']),
        meaning: meaning,
        exEn: rec['Ví dụ (EN)'] || '',
        exVi: rec['Nghĩa ví dụ (VI)'] || ''
      });
    }

    var lessons = Object.keys(map)
      .map(function (k) {
        return {
          id: map[k].id,
          title: map[k].title,
          order: map[k].order,
          wordCount: map[k].words.length,
          words: map[k].words
        };
      })
      .sort(function (a, b) {
        return a.order - b.order || a.title.localeCompare(b.title);
      });

    var wordCount = lessons.reduce(function (sum, l) { return sum + l.wordCount; }, 0);

    return Object.assign({}, meta, {
      totalRows: records.length,
      droppedRows: dropped,
      lessonCount: lessons.length,
      wordCount: wordCount,
      lessons: lessons
    });
  }

  global.SpaceToeic = global.SpaceToeic || {};
  global.SpaceToeic.CsvParser = {
    parseCsvText: parseCsvText,
    normalizePackFromCsv: normalizePackFromCsv
  };
})(window);
