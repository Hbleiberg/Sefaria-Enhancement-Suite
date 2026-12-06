/* What a default package must not hold: any word of a part that is behind a build flag
   (CLAUDE.md, Recordings rule 10). Used by scripts/build.mjs and by the unit tests. */
import fs from 'node:fs';
import path from 'node:path';

export const FLAG_TRACES = /total ?torah|adas ?israel|arianne|audio\.ivritsuite|data\/totaltorah|youtu/i;
const TEXT = /\.(js|mjs|json|html|css|md|txt)$|^LICENSE$/;

/* Every text file under dir (or the file itself) with a trace: [{ file, line, text }]. */
export function findTraces(target) {
  const out = [];
  const visit = p => {
    const st = fs.statSync(p);
    if (st.isDirectory()) { for (const e of fs.readdirSync(p)) visit(path.join(p, e)); return; }
    if (!TEXT.test(path.basename(p))) return;
    fs.readFileSync(p, 'utf8').split('\n').forEach((text, i) => {
      if (FLAG_TRACES.test(text)) out.push({ file: p, line: i + 1, text: text.trim().slice(0, 120) });
    });
  };
  visit(target);
  return out;
}
