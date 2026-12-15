#!/usr/bin/env node
/* gen_skill_docs.mjs — NGUỒN DUY NHẤT của bộ hướng dẫn "giải hình học theo chuẩn của thầy".
 *
 * Nguồn: worker/skill/giai-hinh-hoc/{SKILL.md, references/*.md, assets/*.tex}   (viết tay, chỉnh ở đây)
 * Sinh ra hai nơi dùng chung MỘT nguồn, chỉ khác cách chỉ đường tới tệp khác:
 *   1. worker/src/skill_docs.js  → chủ đề của gs_help (giai, trinh_bay, hang_loat, mau, khung) và tài nguyên MCP.
 *      [[trinh_bay]] thành gs_help(topic="trinh_bay"); mã TikZ trong mẫu được thay bằng một dòng nhắc (do gs_draw_figure sinh ra).
 *   2. (tuỳ chọn) --skill-dir <thư mục>  → thư mục skill đầy đủ để đóng gói .skill (pack_skill.py):
 *      [[trinh_bay]] thành references/trinh_bay.md; tệp .tex giữ nguyên, kèm TikZ.
 *
 * Dùng:  node worker/gen_skill_docs.mjs              ghi src/skill_docs.js
 *        node worker/gen_skill_docs.mjs --check      báo lỗi (mã thoát 1) nếu src/skill_docs.js lỗi thời so với nguồn
 *        node worker/gen_skill_docs.mjs --skill-dir D   ghi D/giai-hinh-hoc/... (đã thay chỗ giữ)
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const SK = path.join(here, 'skill', 'giai-hinh-hoc');
const OUT = path.join(here, 'src', 'skill_docs.js');
const rd = rel => fs.readFileSync(path.join(SK, rel), 'utf8').replace(/\r\n/g, '\n');

const FILES = { skill: 'SKILL.md', trinh_bay: 'references/trinh_bay.md', hang_loat: 'references/hang_loat.md', mau: 'assets/mau_bai_IV.tex', khung: 'assets/khung_nhieu_bai.tex' };
const WORKER_REF = { giai: 'gs_help(topic="giai")', trinh_bay: 'gs_help(topic="trinh_bay")', hang_loat: 'gs_help(topic="hang_loat")', mau: 'gs_help(topic="mau")', khung: 'gs_help(topic="khung")', facts: 'gs_help(topic="facts")' };
const SKILL_REF = { giai: 'SKILL.md', trinh_bay: 'references/trinh_bay.md', hang_loat: 'references/hang_loat.md', mau: 'assets/mau_bai_IV.tex', khung: 'assets/khung_nhieu_bai.tex', facts: 'gs_help(topic="facts")' };

function sub(text, map, where) {
  return text.replace(/\[\[([a-z_]+)\]\]/g, (m, k) => {
    if (!(k in map)) throw new Error(`${where}: chỗ giữ [[${k}]] không có trong bảng thay`);
    return '`' + map[k] + '`';
  });
}
const stripFront = md => md.replace(/^---\n[\s\S]*?\n---\n+/, '');
const frontOf = md => { const m = /^---\n([\s\S]*?)\n---\n/.exec(md); const o = {}; if (m) for (const l of m[1].split('\n')) { const i = l.indexOf(':'); if (i > 0) o[l.slice(0, i).trim()] = l.slice(i + 1).trim(); } return o; };
const elideTikz = tex => tex.replace(/\\begin\{tikzpicture\}[\s\S]*?\\end\{tikzpicture\}/g, '% <<< dán NGUYÊN VĂN mã TikZ mà gs_draw_figure trả về (không sửa, không chú thích) >>>');

const src = Object.fromEntries(Object.entries(FILES).map(([k, rel]) => [k, rd(rel)]));
const front = frontOf(src.skill);
if (!front.name || !front.description) throw new Error('SKILL.md thiếu name hoặc description trong phần đầu');
if (/claude|anthropic/i.test(front.name)) throw new Error('tên skill không được chứa "claude" hay "anthropic"');

/* ---------- 1. chủ đề cho gs_help ---------- */
const PREFACE = {
  giai: 'READ FIRST whenever the teacher asks you to SOLVE, PROVE or write the answer of geometry problems (one, or a whole batch from text/images/files). Vietnamese below because the teacher\'s style is Vietnamese. Short English summary: write the FINAL solution like a human teacher (short, no "Bước k", no \\section per part, no lemma blocks, no ✓ marks, no configuration remarks), \\hfill $\\blacksquare$ at the end of each part, enumerate for multi-part problems; do every verification (GSFacts, including thế hình) in a DRAFT that the server records for you, never in the deliverable; call gs_audit_solution on the clean text; follow the method the teacher asks for.\n\n',
  trinh_bay: 'STYLE GUIDE for the final solution (Vietnamese). Use it while writing; gs_audit_solution checks most of it automatically.\n\n',
  hang_loat: 'BATCH PROTOCOL: many problems at once (text, images, files). Use it together with gs_ledger.\n\n',
  mau: 'GOLD SAMPLE of a finished file: the teacher read it and confirmed it 100% correct and exactly the style he wants. Copy its structure and tone. The TikZ code of its two figures is replaced by one comment line each; paste the code that gs_draw_figure returns.\n\n',
  khung: 'FRAME for a file with SEVERAL problems (same preamble as the gold sample).\n\n',
};
const wk = {
  giai: PREFACE.giai + sub(stripFront(src.skill), WORKER_REF, 'SKILL.md'),
  trinh_bay: PREFACE.trinh_bay + sub(src.trinh_bay, WORKER_REF, 'trinh_bay.md'),
  hang_loat: PREFACE.hang_loat + sub(src.hang_loat, WORKER_REF, 'hang_loat.md'),
  mau: PREFACE.mau + elideTikz(src.mau),
  khung: PREFACE.khung + elideTikz(src.khung),
};
for (const [k, v] of Object.entries(wk)) if (/\[\[[a-z_]+\]\]/.test(v)) throw new Error('còn chỗ giữ chưa thay trong ' + k);

const hash = crypto.createHash('sha1').update(JSON.stringify(src)).digest('hex').slice(0, 12);
const js = `/* GENERATED by worker/gen_skill_docs.mjs from worker/skill/giai-hinh-hoc — DO NOT EDIT BY HAND (sửa nguồn rồi chạy lại).
 * Nguồn duy nhất cho gs_help(topic = giai | trinh_bay | hang_loat | mau | khung), tài nguyên geometry://skill/* và gói .skill. */
export const SKILL_SRC_HASH = ${JSON.stringify(hash)};
export const SKILL_DESCRIPTION = ${JSON.stringify(front.description)};
export const SKILL_DOCS = ${JSON.stringify(wk, null, 1)};
`;

const args = process.argv.slice(2);
if (args.includes('--check')) {
  const cur = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  if (cur !== js) { console.error('src/skill_docs.js lỗi thời: chạy  node worker/gen_skill_docs.mjs'); process.exit(1); }
  console.log('skill_docs.js khớp nguồn (' + hash + ')');
  process.exit(0);
}
fs.writeFileSync(OUT, js);
console.log(`đã ghi ${path.relative(process.cwd(), OUT)} (${js.length} byte; nguồn ${hash}; ${Object.entries(wk).map(([k, v]) => k + ' ' + v.length).join(', ')})`);

/* ---------- 2. thư mục skill đầy đủ ---------- */
const di = args.indexOf('--skill-dir');
if (di >= 0) {
  const base = path.resolve(args[di + 1] || '');
  if (!args[di + 1]) throw new Error('--skill-dir cần một thư mục');
  const root = path.join(base, front.name);
  fs.rmSync(root, { recursive: true, force: true });
  const put = (rel, text) => { const p = path.join(root, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text); };
  put('SKILL.md', sub(src.skill, SKILL_REF, 'SKILL.md'));
  put('references/trinh_bay.md', sub(src.trinh_bay, SKILL_REF, 'trinh_bay.md'));
  put('references/hang_loat.md', sub(src.hang_loat, SKILL_REF, 'hang_loat.md'));
  put('assets/mau_bai_IV.tex', src.mau);
  put('assets/khung_nhieu_bai.tex', src.khung);
  console.log('đã ghi thư mục skill: ' + root);
}
