// In ra JSON {recipes, examples, syntaxRows} từ help.js của Worker (để test_facts_mcp.py chạy lại TẤT CẢ ví dụ trên web thật).
import { FACT_RECIPES, FACT_EXAMPLES } from '../worker/src/help.js';
console.log(JSON.stringify({ recipes: FACT_RECIPES, examples: FACT_EXAMPLES }));
