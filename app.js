// app.js (module)
const $ = (id) => document.getElementById(id);

// DOM
const inputText = $("inputText");
const chunkSizeInput = $("chunkSize");
const topNInput = $("topN");
const fileInput = $("fileInput");
const btnGenerate = $("btnGenerate");
const btnProcess = $("btnProcess");
const btnClear = $("btnClear");
const gfsGrid = $("gfsGrid");
const mapOut = $("mapOut");
const reduceList = $("reduceList");
const btnExport = $("btnExport");

// helpers
function tokenize(text) {
  // Lowercase, replace diacritics (basic), split on non-alphanumeric (keep numbers if any)
  const normalized = text.toLowerCase();
  // split into tokens by non-word (excluding underscore)
  return normalized.split(/[^a-z0-9\-]+/).filter(Boolean);
}

function chunkLines(text, size) {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  const chunks = [];
  for (let i = 0; i < lines.length; i += size) {
    chunks.push(lines.slice(i, i + size));
  }
  // if no newline-delimited lines (single paragraph), fallback to chunk by sentences
  if (chunks.length === 0 && text.trim().length > 0) {
    const sentences = text
      .split(/[\\.\\?!]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    for (let i = 0; i < sentences.length; i += size) {
      chunks.push(sentences.slice(i, i + size));
    }
  }
  return chunks;
}

function renderChunks(chunks) {
  gfsGrid.innerHTML = "";
  chunks.forEach((c, idx) => {
    const div = document.createElement("div");
    div.className = "chunk";
    div.innerHTML = `<h3>Chunk ${idx}</h3><pre>${c.join("\n")}</pre>`;
    gfsGrid.appendChild(div);
  });
}

function mapPhase(chunks) {
  // returns array of [word, 1] pairs (order preserved)
  const pairs = [];
  chunks.forEach((chunk) => {
    chunk.forEach((line) => {
      const toks = tokenize(line);
      toks.forEach((tok) => {
        pairs.push([tok, 1]);
      });
    });
  });
  return pairs;
}

function shufflePhase(pairs) {
  // group by key
  const grouped = Object.create(null);
  for (const [k, v] of pairs) {
    if (!grouped[k]) grouped[k] = [];
    grouped[k].push(v);
  }
  return grouped;
}

function reducePhase(grouped) {
  const reduced = Object.create(null);
  for (const k of Object.keys(grouped)) {
    reduced[k] = grouped[k].reduce((a, b) => a + b, 0);
  }
  return reduced;
}

function renderMap(pairs) {
  mapOut.textContent = JSON.stringify(pairs, null, 2);
}

function renderReduce(reduced, topN = 20) {
  // convert to array and sort desc
  const arr = Object.keys(reduced).map((k) => ({ word: k, count: reduced[k] }));
  arr.sort((a, b) => b.count - a.count || a.word.localeCompare(b.word));
  const top = arr.slice(0, topN);
  reduceList.innerHTML = "";
  top.forEach((item) => {
    const row = document.createElement("div");
    row.className = "reduce-item";
    row.innerHTML = `<span><strong>${item.word}</strong></span><span>${item.count}</span>`;
    reduceList.appendChild(row);
  });
  return arr;
}

function exportCSV(arr) {
  const rows = ["word,count", ...arr.map((r) => `${r.word},${r.count}`)];
  const csv = rows.join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "wordcount.csv";
  a.click();
  URL.revokeObjectURL(url);
}

// events
btnGenerate.addEventListener("click", () => {
  const sample = [
    `Tugas ini membahas algoritma dan struktur data. Tugas diharapkan selesai tepat waktu.
Mahasiswa diminta menuliskan implementasi algoritma sorting (bubble, quick, merge).`,
    `Penjelasan algoritma harus mencakup kompleksitas waktu dan contoh implementasi.
Jelaskan juga perbandingan antara quick sort dan merge sort dalam kasus average.`,
    `Dokumentasikan hasil pengujian dan sertakan screenshot hasil running program.
Tuliskan juga kesimpulan dan saran peningkatan.`,
  ];
  inputText.value = sample.join("\n\n");
});

fileInput.addEventListener("change", (e) => {
  const f = e.target.files && e.target.files[0];
  if (!f) return;
  const reader = new FileReader();
  reader.onload = () => {
    inputText.value = reader.result;
  };
  reader.readAsText(f, "utf-8");
});

btnProcess.addEventListener("click", () => {
  const text = inputText.value.trim();
  if (!text) {
    alert("Masukkan teks atau upload file .txt terlebih dahulu.");
    return;
  }

  const chunkSize = Math.max(1, parseInt(chunkSizeInput.value) || 5);
  const topN = Math.max(1, parseInt(topNInput.value) || 20);

  // 1. chunk (GFS)
  const chunks = chunkLines(text, chunkSize);
  renderChunks(chunks);

  // 2. map
  const pairs = mapPhase(chunks);
  renderMap(pairs);

  // 3. shuffle
  const grouped = shufflePhase(pairs);

  // 4. reduce
  const reduced = reducePhase(grouped);
  const fullArr = renderReduce(reduced, topN);

  // save last result to export
  window._lastResult = fullArr;
});

btnClear.addEventListener("click", () => {
  inputText.value = "";
  gfsGrid.innerHTML = "";
  mapOut.textContent = "";
  reduceList.innerHTML = "";
  window._lastResult = null;
});

btnExport.addEventListener("click", () => {
  if (!window._lastResult)
    return alert("Tidak ada hasil untuk diexport. Proses dulu.");
  exportCSV(window._lastResult);
});
