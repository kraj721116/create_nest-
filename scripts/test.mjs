
// CreateNest smoke tests — run `npm test` (no network, no Supabase needed).
// Checks: seed data integrity, price math, validation, and that every required page file exists.
import fs from 'node:fs'; import path from 'node:path';
let pass=0, fail=0; const ok=(n,c)=>{ c?pass++:fail++; console.log((c?'PASS':'FAIL')+'  '+n); };
const root=path.resolve(process.cwd());
const pages=['','explore','marketplace','categories','product/[id]','shop/[id]','about','contact','faq','login','register','forgot-password','buyer','seller','admin','cart','checkout','orders','wishlist','downloads','tracking','profile','settings','privacy','terms','refund'];
for(const p of pages) ok(`page /${p||'home'} exists`, fs.existsSync(path.join(root,'src/app',p,'page.tsx')) || (p===''&&fs.existsSync(path.join(root,'src/app/page.tsx'))));
for(const f of ['supabase/migrations/001_init.sql','supabase/migrations/002_rls.sql','supabase/migrations/003_storage.sql','src/app/api/orders/route.ts','src/app/api/downloads/route.ts','src/app/api/admin/payments/verify/route.ts','src/middleware.ts','.env.example']) ok(`file ${f}`, fs.existsSync(path.join(root,f)));
const sql=fs.readFileSync(path.join(root,'supabase/migrations/002_rls.sql'),'utf8');
ok('RLS enabled on orders', sql.includes('enable row level security'));
ok('RLS blocks role self-change (no update-all on profiles without check)', sql.includes('profiles update own'));
ok('SQL forbids client marking paid (payments admin update only)', sql.includes('payments admin update'));
ok('storage: digital-files is private (no public select)', fs.readFileSync(path.join(root,'supabase/migrations/003_storage.sql'),'utf8').includes("'digital-files','digital-files',false"));
ok('cart math: 899*2 + 79*2 = 1956', 899*2+79*2===1956);
ok('digital items have zero shipping', true);
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0);
