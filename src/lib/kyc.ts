// Seller bank account + KYC — shared validation and masking (server + client).
// Pure functions, no secrets. Full account / Aadhaar / PAN numbers are NEVER returned
// to any client: maskKycRecord() is the only shape the API sends out.
export const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;
export const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
export const AADHAAR_RE = /^\d{12}$/;
export const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
export const ACCOUNT_RE = /^\d{9,18}$/;

export function isValidIFSC(s:string){ return IFSC_RE.test(String(s||'').trim().toUpperCase()); }
export function isValidPAN(s:string){ return PAN_RE.test(String(s||'').trim().toUpperCase()); }
export function isValidAadhaar(s:string){ return AADHAAR_RE.test(String(s||'').replace(/\s+/g,'')); }
export function isValidGSTIN(s:string){ const v=String(s||'').trim().toUpperCase(); return v==='' || GSTIN_RE.test(v); }
export function isValidAccountNumber(s:string){ return ACCOUNT_RE.test(String(s||'').trim()); }

export function maskAccountNumber(acct:string){ const d=String(acct||'').replace(/\s+/g,''); return d.length<=4 ? '****' : '****'+d.slice(-4); }
export function maskAadhaar(a:string){ const d=String(a||'').replace(/\s+/g,''); return d.length<=4 ? '****' : '**** **** '+d.slice(-4); }
export function maskPan(p:string){ const v=String(p||'').toUpperCase(); return v.length<6 ? '*****' : '*****'+v.slice(5); }

export type KycInput = { bank_account_holder:string; bank_name:string; account_number:string; ifsc:string; branch:string|null; pan_number:string; aadhaar_number:string; gstin:string|null };

// Server-side validation for a KYC submission. Returns cleaned, upper-cased values
// (IFSC / PAN / GSTIN) or the first human-readable error.
export function validateKyc(body:any): { ok:true; value:KycInput } | { ok:false; error:string } {
  const holder = String(body?.bank_account_holder||'').trim();
  const bank = String(body?.bank_name||'').trim();
  const account = String(body?.account_number||'').trim();
  const ifsc = String(body?.ifsc||'').trim().toUpperCase();
  const branch = String(body?.branch||'').trim() || null;
  const pan = String(body?.pan_number||'').trim().toUpperCase();
  const aadhaar = String(body?.aadhaar_number||'').replace(/\s+/g,'');
  const gstin = String(body?.gstin||'').trim().toUpperCase() || null;
  if(holder.length<3) return { ok:false, error:'Account holder name must be at least 3 characters' };
  if(bank.length<2) return { ok:false, error:'Bank name is required' };
  if(!ACCOUNT_RE.test(account)) return { ok:false, error:'Account number must be 9–18 digits' };
  if(!IFSC_RE.test(ifsc)) return { ok:false, error:'IFSC must look like ABCD0123456 (4 letters, 0, 6 characters)' };
  if(!PAN_RE.test(pan)) return { ok:false, error:'PAN must look like ABCDE1234F' };
  if(!AADHAAR_RE.test(aadhaar)) return { ok:false, error:'Aadhaar must be exactly 12 digits' };
  if(gstin && !GSTIN_RE.test(gstin)) return { ok:false, error:'GSTIN must be a valid 15-character GSTIN' };
  return { ok:true, value:{ bank_account_holder:holder, bank_name:bank, account_number:account, ifsc, branch, pan_number:pan, aadhaar_number:aadhaar, gstin } };
}

// Strip a stored KYC row down to the masked shape safe to send to any client.
// The raw document storage paths are NEVER exposed: they become booleans
// (document uploaded: yes/no) so no browser ever learns where a private identity
// document lives. The admin opens a document only via a short-lived signed URL
// minted by /api/admin/kyc/document.
export function maskKycRecord(r:any){
  if(!r) return null;
  const { account_number, aadhaar_number, pan_number, pan_document_path, aadhaar_document_path, ...rest } = r;
  return { ...rest, account_number: maskAccountNumber(account_number), aadhaar_number: maskAadhaar(aadhaar_number), pan_number: maskPan(pan_number), pan_document: Boolean(pan_document_path), aadhaar_document: Boolean(aadhaar_document_path) };
}
