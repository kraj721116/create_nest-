import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

// GET /api/admin/kyc/document?kyc_id=…&document_type=pan|aadhaar — admin-only.
// Returns a short-lived (10-minute) signed URL for one KYC identity document so
// the admin can view the seller's PAN / Aadhaar card photo in a new tab.
//
// The raw storage path is NEVER exposed to the browser: the caller passes only
// the KYC record id + document type, and the path is resolved server-side from
// the seller_kyc row, then validated — it must start with `kyc-documents/` and
// live under that seller's own folder. The bucket is private (no public select
// policy), so the photo is viewable only through this signed URL while it lasts.
const BUCKET = 'kyc-documents';
const SIGNED_URL_SECONDS = 600; // 10 minutes
const DOC_COLUMNS: Record<string, string> = { pan: 'pan_document_path', aadhaar: 'aadhaar_document_path' };

export async function GET(req: Request) {
  try {
    await requireRole('admin');
    const url = new URL(req.url);
    const kycId = url.searchParams.get('kyc_id');
    const documentType = url.searchParams.get('document_type');
    if (!kycId) return NextResponse.json({ error: 'kyc_id required' }, { status: 400 });
    if (documentType !== 'pan' && documentType !== 'aadhaar') {
      return NextResponse.json({ error: "document_type must be 'pan' or 'aadhaar'" }, { status: 400 });
    }
    const admin = createAdminClient();
    const column = DOC_COLUMNS[documentType];
    const { data: row, error } = await admin.from('seller_kyc').select('id, user_id, pan_document_path, aadhaar_document_path').eq('id', kycId).single();
    if (error || !row) return NextResponse.json({ error: 'KYC record not found' }, { status: 404 });
    const path = (row as any)[column] as string | null;
    if (!path) return NextResponse.json({ error: 'No document uploaded for this KYC record' }, { status: 404 });
    // The stored path must be one our own upload route created: inside the
    // private kyc-documents bucket, under this seller's own folder. The upload
    // route stores bucket-relative paths (<user_id>/<type>-<uuid>.<ext>), so
    // anything else is rejected rather than signed.
    if (!path.startsWith(`${row.user_id}/`)) {
      return NextResponse.json({ error: 'Invalid document path' }, { status: 400 });
    }
    const { data, error: signErr } = await admin.storage.from(BUCKET).createSignedUrl(path, SIGNED_URL_SECONDS);
    if (signErr || !data) return NextResponse.json({ error: 'Could not create a view link' }, { status: 500 });
    return NextResponse.json({ signedUrl: data.signedUrl, expires_in_seconds: SIGNED_URL_SECONDS });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || 'Not authorized' }, { status: 403 });
  }
}
