/**
 * Word-Level Caption Alignment
 * Computes word-by-word start/end timestamps using syllable weight & punctuation pauses
 * anchored to actual FFprobe-measured audio duration for each scene.
 */
export function buildWordAlignments(scenes = [], starts = [], ends = []) {
  return scenes.map((sc, sIdx) => {
    const start = Number(starts[sIdx] || 0);
    const end = Number(ends[sIdx] || start + 4);
    const dur = Math.max(0.4, end - start);
    const words = String(sc.cap || sc.vo || '').trim().split(/\s+/).filter(Boolean);
    if (!words.length) return [];

    const weights = words.map((w) => {
      const cleanLen = Math.max(2, w.replace(/[^a-zA-Z0-9]/g, '').length);
      const pauseBoost = /[.,!?]$/.test(w) ? 3.5 : 0;
      return cleanLen + pauseBoost;
    });
    const totalWeight = weights.reduce((a, b) => a + b, 0) || 1;

    let cursor = start;
    return words.map((word, wIdx) => {
      const wDur = (weights[wIdx] / totalWeight) * dur;
      const wStart = Number(cursor.toFixed(3));
      cursor += wDur;
      const wEnd = Number((wIdx === words.length - 1 ? end : cursor).toFixed(3));
      return { word, start: wStart, end: wEnd };
    });
  });
}
