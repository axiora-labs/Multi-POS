'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { internalBarcode } from '@/lib/barcode';
import { ctxOrRedirect, done, fail, safeBack } from '@/lib/action-helpers';

/** Give every active item without a barcode its own in-store barcode. */
export async function assignMissingBarcodes(fd: FormData) {
  const back = safeBack(fd, '/app/inventory/labels');
  const ctx = await ctxOrRedirect(back);
  if (ctx.role === 'cashier') fail(back, 'Only an owner or manager can assign barcodes.');
  const supabase = await createClient();
  const { data: missing, error } = await supabase.from('products').select('id').eq('tenant_id', ctx.tenant.id).eq('is_active', true).is('barcode', null);
  if (error) fail(back, error.message);
  if (!missing?.length) done(back, 'Every active item already has a barcode.');

  let assigned = 0;
  for (const p of missing) {
    // The unique (tenant_id, barcode) index rejects a clash; try a fresh number.
    for (let attempt = 0; attempt < 5; attempt++) {
      const { error: upErr } = await supabase.from('products').update({ barcode: internalBarcode() }).eq('id', p.id).eq('tenant_id', ctx.tenant.id).is('barcode', null);
      if (!upErr) { assigned++; break; }
      if (!/duplicate|unique/i.test(upErr.message)) fail(back, upErr.message);
    }
  }
  revalidatePath('/app/inventory', 'layout');
  revalidatePath('/app/sell');
  done(back, `${assigned} item${assigned === 1 ? '' : 's'} now have a barcode.`);
}
