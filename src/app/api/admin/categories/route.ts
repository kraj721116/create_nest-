import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

function slugify(s:string){ return String(s||'').toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'') || 'category'; }

// GET /api/admin/categories — admin-only. All categories with live product counts.
// GET /api/admin/categories — admin-only. All categories with live product counts.
export async function GET(){
  try{
    await requireRole('admin');
    const admin = createAdminClient();
    const { data: cats, error } = await admin.from('categories').select('*').order('name');
    if(error) throw error;
    const { data: prods } = await admin.from('products').select('category_id');
    const counts: Record<string,number> = {};
    for(const p of (prods||[])) if(p.category_id) counts[p.category_id]=(counts[p.category_id]||0)+1;
    return NextResponse.json({ categories: (cats||[]).map((c:any)=>({ ...c, product_count: counts[c.id]||0 })) });
  }catch(e:any){ return NextResponse.json({error:e.message||'Not authorized'},{status:403}); }
}

// POST {name, icon?} — create a category. Slug is auto-generated and made unique.
export async function POST(req: Request){
  try{
    await requireRole('admin');
    const { name, icon } = await req.json();
    if(!name || String(name).trim().length < 2) return NextResponse.json({error:'Category name must be at least 2 characters'},{status:400});
    const admin = createAdminClient();
    let slug = slugify(name), base = slug, n = 2;
    for(;;){
      const { data } = await admin.from('categories').select('id').eq('slug',slug).maybeSingle();
      if(!data) break;
      slug = `${base}-${n++}`;
    }
    const { data, error } = await admin.from('categories').insert({ name: String(name).trim(), slug, icon: String(icon||'🛍️') }).select().single();
    if(error) throw error;
    return NextResponse.json({ category: data }, { status: 201 });
  }catch(e:any){ return NextResponse.json({error:e.message||'Not authorized'},{status:403}); }
}

// PATCH {category_id, name?, icon?} — rename / re-icon a category.
export async function PATCH(req: Request){
  try{
    await requireRole('admin');
    const { category_id, name, icon } = await req.json();
    if(!category_id) return NextResponse.json({error:'category_id required'},{status:400});
    const patch: Record<string,string> = {};
    if(name !== undefined){
      if(String(name).trim().length < 2) return NextResponse.json({error:'Category name must be at least 2 characters'},{status:400});
      patch.name = String(name).trim();
    }
    if(icon !== undefined) patch.icon = String(icon);
    if(!Object.keys(patch).length) return NextResponse.json({error:'Nothing to update'},{status:400});
    const admin = createAdminClient();
    const { data, error } = await admin.from('categories').update(patch).eq('id',category_id).select().single();
    if(error) throw error;
    return NextResponse.json({ category: data });
  }catch(e:any){ return NextResponse.json({error:e.message||'Not authorized'},{status:403}); }
}

// DELETE {category_id} — only when no products use the category.
export async function DELETE(req: Request){
  try{
    await requireRole('admin');
    const { category_id } = await req.json();
    if(!category_id) return NextResponse.json({error:'category_id required'},{status:400});
    const admin = createAdminClient();
    const { count } = await admin.from('products').select('id',{count:'exact',head:true}).eq('category_id',category_id);
    if((count||0) > 0) return NextResponse.json({error:`Cannot delete: ${count} product(s) still use this category. Move or delete them first.`},{status:400});
    const { error } = await admin.from('categories').delete().eq('id',category_id);
    if(error) throw error;
    return NextResponse.json({ok:true});
  }catch(e:any){ return NextResponse.json({error:e.message||'Not authorized'},{status:403}); }
}
