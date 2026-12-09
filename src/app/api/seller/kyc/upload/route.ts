import { NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { createServerSupabase, getCurrentProfile } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

// POST /api/seller/kyc/upload — upload a PAN or Aadhaar card photo for KYC.
// The seller picks a photo in the seller dashboard; this route stores it in the
// PRIVATE `kyc-documents` bucket (created by supabase/migrations/012_kyc_documents.sql)
// and records only the storage path on the caller's seller_kyc row. The response
// NEVER contains a public URL or the storage path — identity documents are never
// publicly accessible; the admin views them only via a short-lived signed URL
// minted by /api/admin/kyc/document.
// Server-side rules: signed-in only, suspended accounts blocked, document_type
// must be 'pan' or 'aadhaar', JPEG/PNG/WebP only, max 5 MB. The storage path is
// server-generated (<user_id>/<type>-<uuid>.<ext>) — a client-supplied path is
// never trusted. Uploading a document resets the KYC status to 'pending' (same
// as re-submitting the numbers form) so the admin re-reviews it.
// If the seller has no seller_kyc row yet, a placeholder row is created with
// status 'pending'; the numbers form later fills in the bank details without
// wiping the uploaded document paths.
const MAX_SIZE = 5 * 1024 * 1024;
const ALLOWED_TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const BUCKET = 'kyc-documents';
const DOC_COLUMNS: Record<string, string> = { pan: 'pan_document_path', aadhaar: 'aadhaar_document_path' };

export async function POST(req: Request) {
  try {
    const sb = createServerSupabase();
    const { data: { user } } = await sb.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Sign in required' }, { status: 401 });
    const profile = await getCurrentProfile();
    if (!profile) return NextResponse.json({ error: 'Profile not found — finish signing up first' }, { status: 400 });
    if (profile.is_suspended) return NextResponse.json({ error: 'Account suspended' }, { status: 403 });

    const form = await req.formData();
    const documentType = form.get('document_type');
    if (documentType !== 'pan' && documentType !== 'aadhaar') {
      return NextResponse.json({ error: "document_type must be 'pan' or 'aadhaar'" }, { status: 400 });
    }
    const file = form.get('file');
    if (!file || typeof file !== 'object' || !('arrayBuffer' in file)) {
      return NextResponse.json({ error: 'No document photo received' }, { status: 400 });
    }
    const f = file as File;
    const ext = ALLOWED_TYPES[f.type];
    if (!ext) return NextResponse.json({ error: 'Document must be a JPEG, PNG or WebP image' }, { status: 400 });
    if (f.size === 0) return NextResponse.json({ error: 'Document file is empty' }, { status: 400 });
    if (f.size > MAX_SIZE) return NextResponse.json({ error: 'Document must be 5 MB or smaller' }, { status: 400 });

    const admin = createAdminClient();
    const column = DOC_COLUMNS[documentType];
    const path = `${user.id}/${documentType}-${randomUUID()}.${ext}`;
    const { error: upErr } = await admin.storage.from(BUCKET).upload(path, f, { contentType: f.type, upsert: false });
    if (upErr) {
      const msg = /bucket not found/i.test(upErr.message)
        ? 'KYC document storage is not set up yet — run supabase/migrations/012_kyc_documents.sql in Supabase SQL Editor.'
        : upErr.message;
      return NextResponse.json({ error: msg }, { status: 500 });
    }

    // Record the path on the caller's KYC row. If there is no row yet (numbers
    // not submitted), create a placeholder with status 'pending' — the bank
    // fields are NOT NULL in the schema, so they start empty and are filled in
    // by the numbers form, which upserts only its own columns and never wipes
    // the document paths.
    const { data: existing } = await admin.from('seller_kyc').select('id').eq('user_id', user.id).maybeSingle();
    if (existing) {
      const { error } = await admin.from('seller_kyc').update({ [column]: path, status: 'pending', admin_note: null }).eq('id', existing.id);
      if (error) throw error;
    } else {
      const { data: shop } = await admin.from('shops').select('id').eq('owner_id', user.id).maybeSingle();
      const { error } = await admin.from('seller_kyc').insert({
        user_id: user.id, shop_id: shop?.id ?? null,
        bank_account_holder: '', bank_name: '', account_number: '', ifsc: '', branch: null,
        pan_number: '', aadhaar_number: '', gstin: null,
        status: 'pending', admin_note: null, [column]: path,
      });
      if (error) throw error;
    }
    return NextResponse.json({ document_type: documentType, uploaded: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || 'Document upload failed' }, { status: 500 });
  }
}
