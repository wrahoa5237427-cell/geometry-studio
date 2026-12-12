/* gen_facts_syntax.mjs — sinh src/facts_syntax.js (bảng CÚ PHÁP khẳng định của GSFacts) từ chính engine, để gs_help("facts")
 * luôn khớp engine đang dùng. Chạy:  node gen_facts_syntax.mjs <đường-dẫn/gs-facts-engine.js>
 * (build_web.py / đóng gói gọi sẵn; file sinh ra được commit cùng Worker nên deploy không cần engine.) */
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const enginePath = resolve(process.argv[2] || resolve(here, '../stage96/geometry-studio-v9.6/gs-facts-engine.js'));
const F = createRequire(import.meta.url)(enginePath);
if (!F || typeof F.syntaxText !== 'function') { console.error('Không đọc được engine GSFacts ở ' + enginePath); process.exit(1); }
const text = F.syntaxText();
const out = `/* facts_syntax.js — SINH TỰ ĐỘNG bởi gen_facts_syntax.mjs từ gs-facts-engine.js v${F.version}. Đừng sửa tay. */
export const FACTS_ENGINE_VERSION = ${JSON.stringify(String(F.version))};
export const FACTS_SYNTAX = ${JSON.stringify(text)};
`;
writeFileSync(resolve(here, 'src/facts_syntax.js'), out);
console.log('facts_syntax.js: engine ' + F.version + ', ' + text.length + ' ký tự, ' + text.split('\n').length + ' dòng');
