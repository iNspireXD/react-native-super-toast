import { afterEach, expect, it } from '@jest/globals';

import { resolveToast, setToastHostConfig } from '../resolve';
import type { ToastPosition } from '../types';

afterEach(() => setToastHostConfig({}));

it('uses the light palette by default', () => {
  const resolved = resolveToast('1', 'Hello', 'default', {});

  expect(resolved).toMatchObject({
    style: {
      backgroundColor: '#ffffff',
      borderRadius: 16,
      borderWidth: 0,
      paddingHorizontal: 16,
      paddingVertical: 16,
    },
    titleStyle: { color: '#232020', fontWeight: '600', fontSize: 14 },
    iconColor: '#232020',
    swipeDirection: 'up',
    visibleToasts: 3,
    gap: 14,
  });
  expect(resolved.action).toBeUndefined();
});

it('resolves the offset for the edge each toast is anchored to', () => {
  const offsetFor = (position: ToastPosition) =>
    resolveToast('1', 'Hi', 'default', { position }).offset;

  expect(offsetFor('top-center')).toBeUndefined();

  setToastHostConfig({ offset: 24 });
  expect(offsetFor('top-center')).toBe(24);
  expect(offsetFor('bottom-center')).toBe(24);
  expect(offsetFor('center')).toBeUndefined();

  setToastHostConfig({ offset: { top: 8, bottom: 80 } });
  expect(offsetFor('top-center')).toBe(8);
  expect(offsetFor('bottom-center')).toBe(80);

  setToastHostConfig({ offset: { bottom: 80 } });
  expect(offsetFor('top-center')).toBeUndefined();
  expect(offsetFor('bottom-center')).toBe(80);
});

it('applies theme, rich colors, and host settings', () => {
  setToastHostConfig({
    theme: 'dark',
    richColors: true,
    closeButton: true,
    duration: 1500,
    position: 'bottom-center',
    swipeToDismissDirection: 'right',
    enableStacking: true,
    expandOnPress: true,
  });

  expect(resolveToast('1', 'Oops', 'error', {})).toMatchObject({
    style: {
      backgroundColor: '#2d0607',
      borderColor: '#4d0408',
      borderWidth: 1,
    },
    titleStyle: { color: '#ff9ea1' },
    iconColor: '#ff9ea1',
    closeButton: true,
    duration: 1500,
    position: 'bottom-center',
    swipeDirection: 'right',
    enableStacking: true,
    expandOnPress: true,
  });

  expect(
    resolveToast('2', 'Inverted', 'default', { invert: true }).style
      .backgroundColor
  ).toBe('#ffffff');
});

it('merges styles from the host, variant, and toast in order', () => {
  setToastHostConfig({
    toastOptions: {
      style: { padding: 10, borderRadius: 8 },
      success: { backgroundColor: '#00ff00' },
      titleStyle: { fontFamily: 'Inter', fontWeight: 'bold' },
    },
  });

  const resolved = resolveToast('1', 'Styled', 'success', {
    style: { paddingHorizontal: 20 },
    styles: { title: { color: 'red' }, icon: { color: 'blue' } },
    action: { label: 'Open', onClick: () => {} },
    actionButtonTextStyle: { fontSize: 12 },
    duration: Infinity,
  });

  expect(resolved).toMatchObject({
    style: {
      backgroundColor: '#00ff00',
      borderRadius: 8,
      paddingHorizontal: 20,
      paddingVertical: 10,
    },
    titleStyle: { color: 'red', fontFamily: 'Inter', fontWeight: '700' },
    iconColor: 'blue',
    duration: 0,
    action: {
      label: 'Open',
      style: { borderRadius: 999, borderWidth: 1 },
      textStyle: { fontSize: 12, fontWeight: '600' },
    },
  });
});

it('resolves automatic haptics for every variant', () => {
  setToastHostConfig({ haptic: 'auto' });
  const variants = [
    'default',
    'success',
    'warning',
    'error',
    'info',
    'loading',
  ] as const;
  expect(
    variants.map((variant) => resolveToast('1', 'Hello', variant, {}).haptic)
  ).toEqual(['selection', 'success', 'warning', 'error', 'light', 'none']);
});

it('applies per-toast overrides before variant and host defaults', () => {
  expect(resolveToast('1', 'Saved', 'success', {})).toMatchObject({
    haptic: 'none',
    actionHaptic: 'none',
    dismissHaptic: 'none',
    iconAnimationDurationMs: 0,
  });
  setToastHostConfig({
    haptic: 'soft',
    animatedIcons: true,
    haptics: {
      success: 'rigid',
      error: false,
      action: 'auto',
      dismiss: 'auto',
    },
  });
  expect(resolveToast('1', 'Saved', 'success', {})).toMatchObject({
    haptic: 'rigid',
    actionHaptic: 'medium',
    dismissHaptic: 'selection',
    iconAnimationDurationMs: 1000,
  });
  expect(resolveToast('1', 'Oops', 'error', {}).haptic).toBe('none');
  expect(resolveToast('1', 'Hello', 'info', {}).haptic).toBe('soft');
  expect(
    resolveToast('1', 'Saved', 'success', { haptic: 'heavy' }).haptic
  ).toBe('heavy');
  expect(
    resolveToast('1', 'Saved', 'success', {
      haptic: false,
      animatedIcons: false,
    })
  ).toMatchObject({
    haptic: 'none',
    actionHaptic: 'none',
    dismissHaptic: 'none',
    iconAnimationDurationMs: 0,
  });
});

it('uses the host icon speed unless a toast overrides or disables it', () => {
  setToastHostConfig({ animatedIcons: true, iconAnimationSpeed: 'slow' });
  expect(resolveToast('1', 'Saved', 'success', {})).toMatchObject({
    iconAnimationDurationMs: 1500,
    duration: 4000,
  });
  expect(
    resolveToast('1', 'Saved', 'success', {
      iconAnimationSpeed: 'fast',
      duration: 2500,
    })
  ).toMatchObject({ iconAnimationDurationMs: 600, duration: 2500 });
  expect(
    resolveToast('1', 'Saved', 'success', {
      animatedIcons: false,
      iconAnimationSpeed: 'normal',
    }).iconAnimationDurationMs
  ).toBe(0);
});

it('keeps icons static when only a speed is configured', () => {
  setToastHostConfig({ iconAnimationSpeed: 'fast' });
  expect(
    resolveToast('1', 'Saved', 'success', {}).iconAnimationDurationMs
  ).toBe(0);
  expect(
    resolveToast('1', 'Saved', 'success', { animatedIcons: true })
      .iconAnimationDurationMs
  ).toBe(600);
});

it('fits compact presets to content, reserves room for bars and respects overrides', () => {
  setToastHostConfig({ preset: 'island' });
  expect(resolveToast('1', 'Saved', 'success', {})).toMatchObject({
    fitContent: true,
    style: { backgroundColor: '#000000' },
    titleStyle: { color: '#ffffff' },
  });
  expect(
    resolveToast('1', 'Saved', 'success', {
      preset: 'pill',
      style: { borderRadius: 9 },
    })
  ).toMatchObject({
    fitContent: true,
    style: { borderRadius: 9 },
  });
  expect(
    resolveToast('1', 'Uploading', 'loading', { progress: 0.3 })
  ).toMatchObject({
    progressStyle: 'bar',
    island: true,
    fitContent: true,
    iconColor: '#64e6c4',
  });
  expect(
    resolveToast('1', 'Upload', 'loading', { preset: 'pill', progress: 0.5 })
  ).toMatchObject({
    island: false,
    fitContent: false,
  });
  expect(
    resolveToast('1', 'Archived', 'default', { preset: 'snackbar' }).position
  ).toBe('bottom-center');
  expect(
    resolveToast('1', 'Archived', 'default', {
      preset: 'snackbar',
      position: 'center',
    }).position
  ).toBe('center');
});

it('resolves card motion independently from icon timing and combines gesture overrides', () => {
  setToastHostConfig({
    animation: { enter: 'spring', exit: 'fade', duration: 420 },
    gestures: { pauseOnTouch: true, rubberBand: false },
  });
  expect(
    resolveToast('1', 'Saved', 'success', {
      gestures: { hapticOnThreshold: true },
    })
  ).toMatchObject({
    enterMotion: 'spring',
    exitMotion: 'fade',
    motionMs: 420,
    pauseOnTouch: true,
    thresholdHaptic: true,
    rubberBand: false,
  });
  expect(
    resolveToast('2', 'Error', 'error', { animation: 'none' }).exitMotion
  ).toBe('none');
});

it('clamps glass intensity and preserves the solid island', () => {
  setToastHostConfig({
    appearance: { background: 'blur', blurIntensity: 110 },
  });
  expect(resolveToast('1', 'Hello', 'info', {}).blurIntensity).toBe(100);
  expect(
    resolveToast('1', 'Hello', 'info', { preset: 'island' }).blurIntensity
  ).toBe(0);
});

it('keeps audio opt-in, variant-aware and quiet on updates', () => {
  expect(resolveToast('1', 'Hi', 'success', {}).sound).toBe('');
  setToastHostConfig({ sounds: { success: 'chime' } });
  expect(resolveToast('1', 'Hi', 'success', {}).sound).toBe('supertoast_chime');
  expect(resolveToast('1', 'Hi', 'success', {}, true).sound).toBe('');
  expect(resolveToast('1', 'Hi', 'success', { sound: false }).sound).toBe('');
});

it('requests regular Liquid Glass with a blur fallback for the glass preset', () => {
  expect(
    resolveToast('1', 'Saved', 'success', { preset: 'glass' })
  ).toMatchObject({
    glassStyle: 'regular',
    glassInteractive: false,
    glassTinted: false,
    blurIntensity: 60,
  });
});

it('merges host glass settings with toast overrides and rich colors', () => {
  setToastHostConfig({
    appearance: { background: 'liquidGlass', interactive: true },
  });
  expect(
    resolveToast('1', 'Saved', 'success', {
      appearance: { glassStyle: 'clear' },
      richColors: true,
    })
  ).toMatchObject({
    glassStyle: 'clear',
    glassInteractive: true,
    glassTinted: true,
  });
});

it('respects explicit blur, solid surfaces, zero intensity and island overrides', () => {
  setToastHostConfig({
    preset: 'glass',
    appearance: { interactive: true, background: 'liquidGlass' },
  });
  expect(
    resolveToast('1', 'Saved', 'info', {
      appearance: { background: 'blur' },
    })
  ).toMatchObject({
    glassStyle: 'none',
    glassInteractive: false,
    blurIntensity: 60,
  });
  for (const options of [
    { appearance: { background: 'solid' } },
    { appearance: { blurIntensity: 0 } },
    { preset: 'island' },
  ] as const) {
    expect(resolveToast('1', 'Saved', 'info', options)).toMatchObject({
      glassStyle: 'none',
      glassInteractive: false,
      blurIntensity: 0,
    });
  }
});
