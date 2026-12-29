import assert from 'node:assert/strict';
import { it } from 'node:test';
import type { MaskedEntityProfile } from '../src/profile/index.ts';
import { renderMemoForms } from '../src/ui/render-panels.ts';

it('requires a client before saving a position memo and lists clients by name', () => {
  const empty = renderMemoForms(null);
  assert.match(empty, /id="pos-save"[^>]* disabled/);
  assert.match(empty, /id="bm-save"[^>]* disabled/);
  assert.match(empty, /Add a client/);
  const profile = {
    clients: [{ clientId: 'client-1', displayName: 'Bayou <Seafood>', maskedTin: '' }],
    activeClientId: 'client-1',
  } as unknown as MaskedEntityProfile;
  const ready = renderMemoForms(profile);
  assert.doesNotMatch(ready, /id="(?:pos-save|bm-save)"[^>]* disabled/);
  assert.match(ready, /<option value="client-1" selected>Bayou &lt;Seafood&gt;<\/option>/);
});
