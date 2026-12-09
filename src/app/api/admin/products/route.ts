import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

// GET /api/admin/products — admin-only. Real products + shops + live stats from Supabase.
// No hardcoded counts: every number comes from the database. If this fails the admin
// UI shows the error instead of fake demo numbers.
export async function GET(){
  try{
    await requireRole('admin');
    const admin = createAdminClient();
    const [{ data: products, error: pErr }, { data: shops, error: sErr }] = await Promise.all([
      admin.from('products').select('*, shops(name, owner_id)').order('created_at',{ascending:false}),
      admin.from('shops').select('*').order('created_at',{ascending:false}),
    ]);
    if(pErr) throw pErr;
    if(sErr) throw sErr;
    const { count: users } = await admin.from('profiles').select('id',{count:'exact',head:true});
    const { count: sellers } = await admin.from('profiles').select('id',{count:'exact',head:true}).eq('role','seller');
    const { count: pendingPayments } = await admin.from('payments').select('id',{count:'exact',head:true}).eq('status','pending');
    const { count: refundedOrders } = await admin.from('orders').select('id',{count:'exact',head:true}).eq('status','refunded');
    const { data: paidOrders } = await admin.from('orders').select('total').eq('payment_status','paid');
    const sales = (paidOrders||[]).reduce((a,o)=>a+Number(o.total||0),0);
    const list = products||[];
    const shopList = shops||[];
    return NextResponse.json({
      products: list,
      shops: shopList,
      stats: {
        users: users||0, sellers: sellers||0,
        liveProducts: list.filter(p=>p.status==='approved').length,
        sales,
        pendingProducts: list.filter(p=>p.status==='pending').length,
        pendingShops: shopList.filter(s=>!s.is_approved).length,
        pendingPayments: pendingPayments||0,
        refundedOrders: refundedOrders||0,
      },
    });
  }catch(e:any){ return NextResponse.json({error:e.message||'Not authorized'},{status:403}); }
}

// POST {product_id, status:'approved'|'rejected'} — admin-only product approval.
export async function POST(req: Request){
  try{ await requireRole('admin'); const { product_id, status } = await req.json();
    if(!['approved','rejected'].includes(status)) return NextResponse.json({error:'Invalid status'},{status:400});
    const admin = createAdminClient();
    const { error } = await admin.from('products').update({status}).eq('id',product_id);
    if(error) throw error; return NextResponse.json({ok:true});
  }catch(e:any){ return NextResponse.json({error:e.message||'Not authorized'},{status:403}); }
}

// DELETE {product_id} — admin-only product removal.
export async function DELETE(req: Request){
  try{ await requireRole('admin'); const { product_id } = await req.json();
    if(!product_id) return NextResponse.json({error:'product_id required'},{status:400});
    const admin = createAdminClient();
    const { error } = await admin.from('products').delete().eq('id',product_id);
    if(error) throw error; return NextResponse.json({ok:true});
  }catch(e:any){ return NextResponse.json({error:e.message||'Not authorized'},{status:403}); }
}
