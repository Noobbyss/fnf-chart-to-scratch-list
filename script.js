function setStatus(message, type = "") {
  const statusEl = document.getElementById("status");
  statusEl.textContent = message;
  statusEl.className = type ? type : "";
}

function setCount(count) {
  const countEl = document.getElementById("count");
  countEl.textContent = count ? `${count} notes` : "";
}

// Map FNF note index to unified 0–7 where 0–3 = opponent, 4–7 = player
function mapNoteIndex(originalIndex, mustHitSection) {
  if (!mustHitSection) {
    // Opponent's turn: chart already has 0–3 opponent, 4–7 player
    return originalIndex;
  }

  // Player's turn: 0–3 are player, 4–7 are opponent in the chart
  if (originalIndex >= 0 && originalIndex <= 3) {
    // Player notes -> shift to 4–7
    return originalIndex + 4;
  }
  if (originalIndex >= 4 && originalIndex <= 7) {
    // Opponent notes -> shift to 0–3
    return originalIndex - 4;
  }

  return originalIndex;
}

function convertChart(jsonText, timeMode = "raw") {
  let data;
  try {
    data = JSON.parse(jsonText);
  } catch (e) {
    throw new Error("Invalid JSON");
  }

  const song = data.song || data; // support both top-level and song-wrapper
  const sections = song.notes || song.sections;
  if (!Array.isArray(sections)) {
    throw new Error("Could not find song.notes array in chart");
  }

  const notesOut = [];

  for (const section of sections) {
    if (!section) continue;
    const mustHitSection = !!section.mustHitSection;
    const sectionNotes = section.sectionNotes || section.notes;
    if (!Array.isArray(sectionNotes)) continue;

    for (const note of sectionNotes) {
      // Expected format: [time, noteIndex, length, (optional)type]
      if (!Array.isArray(note) || note.length < 2) continue;

      const time = note[0];
      const noteIndex = note[1];

      if (typeof time !== "number" || typeof noteIndex !== "number") continue;

      const mappedIndex = mapNoteIndex(noteIndex, mustHitSection);

      // Only keep 0–7 range
      if (mappedIndex < 0 || mappedIndex > 7) continue;

      notesOut.push({ time, note: mappedIndex });
    }
  }

  // Sort by time (ascending)
  notesOut.sort((a, b) => a.time - b.time);

  // Format: each line "time*note"
  const lines = notesOut.map(({ time, note }) => {
    let outTime = time;
    if (timeMode === "seconds") {
      outTime = (time / 1000).toFixed(3);
    }
    return `${outTime}*${note}`;
  });

  return { text: lines.join("\n"), count: notesOut.length };
}

function setup() {
  const inputEl = document.getElementById("input-json");
  const outputEl = document.getElementById("output-text");
  const fileInput = document.getElementById("file-input");
  const timeModeEl = document.getElementById("time-mode");
  const convertBtn = document.getElementById("convert-btn");
  const clearBtn = document.getElementById("clear-btn");
  const copyBtn = document.getElementById("copy-btn");
  const downloadBtn = document.getElementById("download-btn");

  convertBtn.addEventListener("click", () => {
    const text = inputEl.value.trim();
    if (!text) {
      setStatus("Paste chart JSON or choose a file first", "error");
      return;
    }

    const mode = timeModeEl ? timeModeEl.value : "raw";

    try {
      const { text: out, count } = convertChart(text, mode);
      outputEl.value = out;
      setCount(count);
      setStatus("Converted successfully", "ok");
    } catch (err) {
      outputEl.value = "";
      setCount(0);
      setStatus(err.message || "Conversion error", "error");
    }
  });

  clearBtn.addEventListener("click", () => {
    inputEl.value = "";
    outputEl.value = "";
    fileInput.value = "";
    setCount(0);
    setStatus("");
  });

  fileInput.addEventListener("change", () => {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = e => {
      inputEl.value = e.target.result || "";
      setStatus(`Loaded file: ${file.name}`, "ok");
    };
    reader.onerror = () => {
      setStatus("Failed to read file", "error");
    };
    reader.readAsText(file);
  });

  copyBtn.addEventListener("click", async () => {
    const text = outputEl.value;
    if (!text) {
      setStatus("Nothing to copy", "error");
      return;
    }

    try {
      await navigator.clipboard.writeText(text);
      setStatus("Copied to clipboard", "ok");
    } catch {
      setStatus("Clipboard copy failed", "error");
    }
  });

  downloadBtn.addEventListener("click", () => {
    const text = outputEl.value;
    if (!text) {
      setStatus("Nothing to download", "error");
      return;
    }

    try {
      const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "fnf_chart_scratch_list.txt";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setStatus("Downloaded .txt file", "ok");
    } catch {
      setStatus("Download failed", "error");
    }
  });
}

document.addEventListener("DOMContentLoaded", setup);