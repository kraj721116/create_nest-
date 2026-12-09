
import type { Category, Product, Shop } from '@/lib/types';
export const CATEGORIES: Category[] = [
 {id:'c1',name:'Jewellery',slug:'jewellery',icon:'💍',image:'https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?w=400'},
 {id:'c2',name:'Home Decor',slug:'home-decor',icon:'🏠',image:'https://images.unsplash.com/photo-1513519245088-0e12902e5a38?w=400'},
 {id:'c3',name:'Digital Art',slug:'digital-art',icon:'🎨',image:'https://images.unsplash.com/photo-1541961017774-22349e4a1262?w=400'},
 {id:'c4',name:'Templates',slug:'templates',icon:'📄',image:'https://images.unsplash.com/photo-1586717791821-3f44a563fa4c?w=400'},
 {id:'c5',name:'Clothing',slug:'clothing',icon:'👗',image:'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=400'},
 {id:'c6',name:'E-books',slug:'ebooks',icon:'📚',image:'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=400'},
 {id:'c7',name:'Gifts',slug:'gifts',icon:'🎁',image:'https://images.unsplash.com/photo-1549465220-1a8b9238cd48?w=400'},
 {id:'c8',name:'Fonts',slug:'fonts',icon:'🔤',image:'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=400'},
];
export const SHOPS: Shop[] = [
 {id:'s1',owner_id:'u-seller1',name:'Meera Handmade',slug:'meera-handmade',description:'Handcrafted jewellery & brass decor from Jaipur. Small-batch, made to order.',logo_url:'https://images.unsplash.com/photo-1611591437281-460bfbe1220a?w=200',banner_url:'https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?w=800',rating:4.9,sales:1240,is_approved:true,created_at:'2024-01-10'},
 {id:'s2',owner_id:'u-seller2',name:'Pixel Nest Studio',slug:'pixel-nest-studio',description:'Printable wall art, Notion templates & brand kits. Instant download.',logo_url:'https://images.unsplash.com/photo-1561070791-2526d30994b5?w=200',banner_url:'https://images.unsplash.com/photo-1541961017774-22349e4a1262?w=800',rating:4.8,sales:3120,is_approved:true,created_at:'2024-02-02'},
 {id:'s3',owner_id:'u-seller3',name:'Clay & Co.',slug:'clay-and-co',description:'Wheel-thrown ceramics for slow mornings.',logo_url:'https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?w=200',banner_url:'https://images.unsplash.com/photo-1610701596007-11502861dcfa?w=800',rating:4.7,sales:860,is_approved:true,created_at:'2024-03-15'},
];
const img=(id:string)=>({id:'im-'+id,url:`https://images.unsplash.com/${id}?w=800&q=80`});
export const PRODUCTS: Product[] = [
 {id:'p1',shop_id:'s1',category_id:'c1',title:'Handmade Brass Jhumka Earrings',description:'Handcrafted brass jhumkas with intricate filigree work. Hypoallergenic posts, gift-ready box included. Each pair is made to order in Jaipur.',price:899,compare_at_price:1299,product_type:'physical',status:'approved',stock:12,shipping_fee:79,rating:4.9,review_count:214,sales:640,created_at:'2025-01-05',images:[img('photo-1611591437281-460bfbe1220a'),img('photo-1515562141207-7a88fb7ce338')]},
 {id:'p2',shop_id:'s2',category_id:'c3',title:'Boho Printable Wall Art Set — 12 Prints',description:'12 high-resolution boho wall art prints (300 DPI, A4 + US Letter). Instant download after purchase, print at home or at a local shop.',price:349,product_type:'digital',status:'approved',stock:9999,shipping_fee:0,rating:4.8,review_count:512,sales:1890,created_at:'2025-02-01',images:[img('photo-1541961017774-22349e4a1262'),img('photo-1513519245088-0e12902e5a38')]},
 {id:'p3',shop_id:'s3',category_id:'c2',title:'Hand-Thrown Ceramic Vase — Sand',description:'Wheel-thrown stoneware vase in warm sand glaze. 22 cm tall. Food-safe, watertight, each piece slightly unique.',price:1499,product_type:'physical',status:'approved',stock:6,shipping_fee:149,rating:4.7,review_count:98,sales:210,created_at:'2025-03-10',images:[img('photo-1578749556568-bc2c40e68b61'),img('photo-1610701596007-11502861dcfa')]},
 {id:'p4',shop_id:'s2',category_id:'c4',title:'Notion Creator Business Template',description:'Plan content, track income and manage clients in one Notion workspace. 20+ linked databases, setup guide included.',price:499,product_type:'digital',status:'approved',stock:9999,shipping_fee:0,rating:4.9,review_count:301,sales:980,created_at:'2025-04-02',images:[img('photo-1586717791821-3f44a563fa4c')]},
 {id:'p5',shop_id:'s1',category_id:'c5',title:'Block-Print Cotton Kurta — Indigo',description:'Hand block-printed soft cotton kurta. Relaxed fit, sizes XS–XL. Wash cold, dry in shade.',price:1799,compare_at_price:2299,product_type:'physical',status:'approved',stock:8,shipping_fee:99,rating:4.6,review_count:76,sales:180,created_at:'2025-05-12',images:[img('photo-1594633312681-425c7b97ccd1'),img('photo-1521572163474-6864f9cf17ab?w=800')]},
 {id:'p6',shop_id:'s2',category_id:'c6',title:'The Slow Maker — E-book on Handmade Business',description:'128-page e-book: pricing, photography, marketplace listings & launch plan. PDF + EPUB.',price:599,product_type:'digital',status:'approved',stock:9999,shipping_fee:0,rating:4.8,review_count:143,sales:420,created_at:'2025-06-01',images:[img('photo-1544716278-ca5e3f4abd8c')]},
 {id:'p7',shop_id:'s3',category_id:'c2',title:'Ceramic Breakfast Bowl Set of 2',description:'Two speckled stoneware bowls, 700 ml each. Microwave & dishwasher safe.',price:999,product_type:'physical',status:'approved',stock:15,shipping_fee:99,rating:4.8,review_count:61,sales:140,created_at:'2025-07-08',images:[img('photo-1610701596007-11502861dcfa')]},
 {id:'p8',shop_id:'s2',category_id:'c8',title:'Nest Sans — Hand-Lettered Font Family',description:'A warm hand-lettered font in Regular + Bold, OTF/TTF, commercial licence included.',price:799,product_type:'digital',status:'approved',stock:9999,shipping_fee:0,rating:4.9,review_count:88,sales:260,created_at:'2025-08-20',images:[img('photo-1618005182384-a83a8bd57fbe')]},
 {id:'p9',shop_id:'s1',category_id:'c7',title:'Personalised Gift Box — Diwali Edition',description:'Hand-poured candle, brass diya & greeting card in a keepsake box. Add a gift note at checkout.',price:1199,product_type:'physical',status:'pending',stock:20,shipping_fee:99,rating:0,review_count:0,sales:0,created_at:'2025-09-01',images:[img('photo-1549465220-1a8b9238cd48')]},
];
export const shopById=(id:string)=>SHOPS.find(s=>s.id===id);
export const productById=(id:string)=>PRODUCTS.find(p=>p.id===id);
export function enrich(p:Product):Product{ return {...p, shop:p.shop||shopById(p.shop_id), category:p.category||CATEGORIES.find(c=>c.id===p.category_id)}; }
export const APPROVED = PRODUCTS.filter(p=>p.status==='approved').map(enrich);
