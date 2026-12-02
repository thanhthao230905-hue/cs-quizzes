// ===== TEMPLATE FOR A NEW SUBJECT =====
// 1. Copy this file and rename it (e.g. data/ds.js)
// 2. Edit id / name / cards below
// 3. Add <script src="data/ds.js"></script> to index.html (before js/app.js)
//
// Any text field can be a plain string (shown in both languages) or { en: "...", zh: "..." }.
// options: plain array, or { en: [...], zh: [...] }; answer = index of the correct option (from 0).
// level: 1 (basic) / 2 (intermediate) / 3 (advanced)
// code (optional): snippet shown under the question. Wrap text in `backticks` for inline code.
(window.SUBJECTS = window.SUBJECTS || []).push({
  id: "ds",                      // must be unique
  name: { en: "Data Structures", zh: "数据结构" },
  emoji: "🌳",
  color: "#50fa7b",
  file: "ds.c",
  desc: { en: "Short description", zh: "简介" },
  cards: [
    { id: "ds-01", level: 1, topic: { en: "Topic", zh: "知识点" },
      q: { en: "Question?", zh: "问题？" },
      options: { en: ["Correct", "Wrong 1", "Wrong 2", "Wrong 3"], zh: ["正确", "错误 1", "错误 2", "错误 3"] }, answer: 0,
      explain: { en: "Why.", zh: "原因。" } },
  ],
});
