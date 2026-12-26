// Find the largest text size, and its line breaks, that fits a box.
// measure(text, size) returns the width of the text at that size.

export function cleanLabel(text) {
  return [...text.replace(/\s+/g, ' ').trim()].slice(0, 40).join('');
}

export function wrap(text, size, width, measure) {
  const lines = [];
  let line = '';
  for (let word of text.split(' ')) {
    if (line && measure(`${line} ${word}`, size) <= width) {
      line += ` ${word}`;
      continue;
    }
    if (line) lines.push(line);
    line = '';
    // A word wider than the box is split between letters.
    for (const ch of word) {
      if (line && measure(line + ch, size) > width) {
        lines.push(line);
        line = '';
      }
      line += ch;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function fitLabel(text, width, height, measure, max = 40, min = 8) {
  const longest = text.split(' ').reduce((a, b) => (b.length > a.length ? b : a), '');
  for (let size = max; size > min; size--) {
    if (measure(longest, size) > width) continue;
    const lines = wrap(text, size, width, measure);
    if (lines.length * size * 1.05 <= height) return { size, lines };
  }
  return { size: min, lines: wrap(text, min, width, measure) };
}
