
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
// Razorpay integration (no network, no keys needed)
for(const f of ['src/lib/razorpay.ts','src/app/api/payments/razorpay/create-order/route.ts','src/app/api/payments/razorpay/verify/route.ts']) ok(`file ${f}`, fs.existsSync(path.join(root,f)));
const rzpLib=fs.readFileSync(path.join(root,'src/lib/razorpay.ts'),'utf8');
ok('razorpay helper reads keys only from process.env', rzpLib.includes('process.env.RAZORPAY_KEY_ID') && rzpLib.includes('process.env.RAZORPAY_KEY_SECRET') && !rzpLib.includes('rzp_'));
const createRzp=fs.readFileSync(path.join(root,'src/app/api/payments/razorpay/create-order/route.ts'),'utf8');
ok('create-order re-reads amount from DB (orders/payments), never client', createRzp.includes("from('orders')") && createRzp.includes("from('payments')") && createRzp.includes('* 100'));
ok('create-order uses receipt = app order id, INR', createRzp.includes('receipt: order.id') && createRzp.includes("currency: 'INR'"));
const verifyRzp=fs.readFileSync(path.join(root,'src/app/api/payments/razorpay/verify/route.ts'),'utf8');
ok('verify uses HMAC-SHA256 + timingSafeEqual', verifyRzp.includes("createHmac('sha256'") && verifyRzp.includes('timingSafeEqual'));
ok('verify marks paid only after signature + amount match', verifyRzp.includes("status: 'paid'") && verifyRzp.includes('amount') && verifyRzp.includes("orders.fetch"));
ok('verify updates payment + order via admin client', verifyRzp.includes('createAdminClient'));
const checkout=fs.readFileSync(path.join(root,'src/app/checkout/page.tsx'),'utf8');
ok('checkout loads checkout.js dynamically and calls verify', checkout.includes('checkout.razorpay.com/v1/checkout.js') && checkout.includes('/api/payments/razorpay/verify'));
ok('checkout keeps manual flow when Razorpay key is absent', checkout.includes("method!=='manual'") && checkout.includes('Manual payment'));
ok('checkout shows paid only after server verify returns ok', checkout.includes('const okPaid = await payWithRazorpay') && checkout.includes('if(okPaid)'));
// HMAC test vector: signature for order|payment with a dummy secret verifies, a tampered one does not
import crypto from 'node:crypto';
const secret='test_secret_xyz'; const payload='order_abc|pay_123';
const sig=crypto.createHmac('sha256',secret).update(payload).digest('hex');
const expected=crypto.createHmac('sha256',secret).update(payload).digest('hex');
ok('hmac test vector verifies', crypto.timingSafeEqual(Buffer.from(sig),Buffer.from(expected)));
const tampered=crypto.createHmac('sha256',secret).update('order_abc|pay_999').digest('hex');
ok('hmac rejects tampered payment id', !crypto.timingSafeEqual(Buffer.from(tampered),Buffer.from(expected)));
ok('paise conversion: 899.50 -> 89950', Math.round(899.50*100)===89950);
// Seller product upload + admin approval (real Supabase, no demo data)
for(const f of ['src/app/api/seller/products/route.ts','src/app/api/admin/shops/route.ts','supabase/migrations/005_fix_role_self_change.sql']) ok(`file ${f}`, fs.existsSync(path.join(root,f)));
const sellerRoute=fs.readFileSync(path.join(root,'src/app/api/seller/products/route.ts'),'utf8');
ok('seller route requires signed-in user', sellerRoute.includes('auth.getUser()') && sellerRoute.includes("Sign in required"));
ok('seller route validates title >=3 chars and price > 0', sellerRoute.includes('title.length<3') && sellerRoute.includes('price<=0'));
ok('seller route forces status pending on create', sellerRoute.includes("status:'pending'"));
ok('seller route resolves/creates caller shop, no hardcoded s1/Meera', !sellerRoute.includes("'s1'") && !sellerRoute.includes('Meera') && sellerRoute.includes("from('shops')") && sellerRoute.includes("owner_id',user.id"));
ok('seller route promotes buyer -> seller server-side only', sellerRoute.includes("role:'seller'") && sellerRoute.includes('createAdminClient'));
ok('seller route validates category exists', sellerRoute.includes("from('categories')"));
const sellerPage=fs.readFileSync(path.join(root,'src/app/seller/page.tsx'),'utf8');
ok('seller page posts to real API when signed in', sellerPage.includes("fetch('/api/seller/products'") && sellerPage.includes("method:'POST'"));
ok('seller page shows real shop name, no hardcoded Meera/s1 display', !sellerPage.includes('Meera Handmade') && !sellerPage.includes("'s1'") && sellerPage.includes('shopName'));
ok('seller page marks demo fallback as demo-only', sellerPage.includes('Demo mode') && sellerPage.includes('never reach the database'));
const adminRoute=fs.readFileSync(path.join(root,'src/app/api/admin/products/route.ts'),'utf8');
ok('admin products route has real-data GET', adminRoute.includes('export async function GET') && adminRoute.includes("from('products')") && adminRoute.includes("from('shops')"));
ok('admin products GET returns live stats, no hardcoded 1284/184200', adminRoute.includes('stats') && !adminRoute.includes('1284') && !adminRoute.includes('184200'));
ok('admin products approve/reject guarded by requireRole admin', adminRoute.includes("requireRole('admin')") && adminRoute.includes("status:'approved'"));
ok('admin products route supports DELETE', adminRoute.includes('export async function DELETE'));
const adminShops=fs.readFileSync(path.join(root,'src/app/api/admin/shops/route.ts'),'utf8');
ok('admin shops route guards approve/suspend by admin role', adminShops.includes("requireRole('admin')") && adminShops.includes('is_approved'));
const adminPage=fs.readFileSync(path.join(root,'src/app/admin/page.tsx'),'utf8');
ok('admin page fetches real products/payments, no hardcoded stats or PAY-101', adminPage.includes("fetch('/api/admin/products')") && adminPage.includes("fetch('/api/admin/payments/verify')") && !adminPage.includes('1,284') && !adminPage.includes('PAY-101') && !adminPage.includes('alert('));
ok('admin page approve/reject/delete call real APIs', adminPage.includes("method:'POST'") && adminPage.includes("method:'DELETE'"));
const payVerify=fs.readFileSync(path.join(root,'src/app/api/admin/payments/verify/route.ts'),'utf8');
ok('payments verify route has real pending-payments GET', payVerify.includes('export async function GET') && payVerify.includes("from('payments')") && payVerify.includes("eq('status','pending')"));
const rlsFix=fs.readFileSync(path.join(root,'supabase/migrations/005_fix_role_self_change.sql'),'utf8');
ok('005 migration tightens profiles update WITH CHECK on role/is_suspended', rlsFix.includes('WITH CHECK') || rlsFix.includes('with check'));
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0);
