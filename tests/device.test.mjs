import test from 'node:test';
import assert from 'node:assert/strict';
import { isMobileDevice, isReadOnlyDevice, isSmartphone } from '../assets/js/device.js';
import { appReducer, createAppState } from '../assets/js/appState.js';
test('smartphones and iPad are read only while desktop browsers and Android tablets stay editable', () => {
  for (const userAgent of ['Mozilla iPhone Mobile Safari', 'Mozilla Android 14 Mobile Chrome', 'Windows Phone IEMobile']) assert(isReadOnlyDevice({ userAgent }));
  assert(isReadOnlyDevice({ platform: 'iPad' }));
  assert(isReadOnlyDevice({ userAgent: 'Macintosh Safari' }, { ontouchend: null }));
  assert(isReadOnlyDevice({ userAgentData: { mobile: true } }));
  assert(!isReadOnlyDevice({ userAgent: 'Macintosh Chrome', platform: 'MacIntel' }));
  assert(!isReadOnlyDevice({ userAgent: 'Android 14 Tablet Chrome' }));
  assert(!isReadOnlyDevice({ userAgent: 'Android 14 Tablet Chrome', userAgentData: { mobile: true } }));
  assert(isReadOnlyDevice({ userAgent: 'Android 14 Mobile Chrome', userAgentData: { mobile: true } }));
});
test('device protection cannot be unlocked and survives file sessions', () => {
  let state = createAppState(true, true);
  assert.equal(appReducer(state, { type: 'viewOnly' }), state);
  state = appReducer(state, { type: 'open', session: { fileName: 'test.csv', transactions: [] } });
  state = appReducer(state, { type: 'close' });
  assert.equal(state.deviceReadOnly, true);
  assert.equal(state.viewOnlyMode, true);
});

test('smartphone detection distinguishes Android and Apple tablets from phones', () => {
  assert(isSmartphone({ platform: 'iPhone' }));
  assert(isSmartphone({ userAgent: 'Android 14 Mobile Chrome' }));
  assert(isSmartphone({ userAgentData: { mobile: true } }));
  assert(!isSmartphone({ platform: 'iPad', userAgentData: { mobile: true } }));
  assert(!isSmartphone({ userAgent: 'Android 14 Tablet Chrome', userAgentData: { mobile: true } }));
  assert(!isSmartphone({ userAgent: 'Macintosh Safari', platform: 'MacIntel' }));
});

test('desktop-only views exclude Android tablets without preventing CSV editing', () => {
  assert(isMobileDevice({ userAgent: 'Android 14 Tablet Chrome' }));
  assert(isMobileDevice({ userAgent: 'Macintosh Safari' }, { ontouchend: null }));
  assert(isMobileDevice({ userAgent: 'iPhone Mobile Safari' }));
  assert(!isMobileDevice({ userAgent: 'Macintosh Safari' }, {}));
});
