# React Native Super Toast

<p align="center">
  <a href="https://supertoast.karkiaswin.com.np/">
    <img src="https://raw.githubusercontent.com/iNspireXD/react-native-super-toast/main/docs/assets/super-toast-banner.png" alt="Super Toast — Toasts that render above everything." width="100%" />
  </a>
</p>

<p align="center">
  <a href="https://supertoast.karkiaswin.com.np/docs">Documentation</a>
  ·
  <a href="https://www.npmjs.com/package/react-native-super-toast">npm</a>
  ·
  <a href="https://github.com/iNspireXD/react-native-super-toast/issues">Issues</a>
</p>

A native toast notification library for React Native, built with a TurboModule
for iOS and Android. Show success, error, loading, and actionable toasts above
native modals and bottom sheets, with automatic keyboard avoidance.

[![npm version](https://img.shields.io/npm/v/react-native-super-toast.svg)](https://www.npmjs.com/package/react-native-super-toast)
[![npm downloads](https://img.shields.io/npm/dm/react-native-super-toast.svg)](https://www.npmjs.com/package/react-native-super-toast)
[![CI](https://github.com/iNspireXD/react-native-super-toast/actions/workflows/ci.yml/badge.svg)](https://github.com/iNspireXD/react-native-super-toast/actions/workflows/ci.yml)
[![MIT license](https://img.shields.io/badge/license-MIT-blue.svg)](https://github.com/iNspireXD/react-native-super-toast/blob/main/LICENSE)

For installation guides, API details, examples, and demos, visit the
[Super Toast documentation](https://supertoast.karkiaswin.com.np/docs).

[Quickstart](#installation) · [Toasts above modals](#show-a-toast-above-a-react-native-modal) · [Keyboard behavior](#keyboard) · [Compatibility](#compatibility) · [Troubleshooting](#troubleshooting)

## Native modal demos

See React Native Super Toast display toast notifications above native modals on
iOS and Android.

| iOS                                                                                                                                                                                                                              | Android                                                                                                                                                                                                                                  |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| <img src="https://raw.githubusercontent.com/iNspireXD/react-native-super-toast/main/docs/assets/native-modal-ios.gif" alt="React Native Super Toast demo showing toast notifications above a native modal on iOS" width="280" /> | <img src="https://raw.githubusercontent.com/iNspireXD/react-native-super-toast/main/docs/assets/native-modal-android.gif" alt="React Native Super Toast demo showing toast notifications above a native modal on Android" width="280" /> |

## Features

- A small imperative `toast()` API with a single `<ToastHost />`
- A code-generated native module (TurboModule) connecting the JavaScript API to
  native iOS and Android implementations
- `success`, `error`, `warning`, `info`, `loading`, and `promise` variants
- Title, description, action, and cancel buttons
- Light, dark, and system themes, with optional rich colors
- Top, bottom, or center positions, listed or stacked
- Keyboard aware out of the box: bottom and center toasts move above the
  keyboard, with no setup or extra dependency
- Swipe up or left to dismiss, plus an optional close button
- Updating a toast in place, `toast.wiggle`, semantic haptics, animated icons, and image, text, or font
  icons
- Rendered natively on both platforms (dialog windows on Android, an overlay
  `UIWindow` on iOS), with no Reanimated, Gesture Handler, Screens, or SVG
  dependency

## Accessibility

Toasts announce their title and optional description through VoiceOver on iOS
and TalkBack on Android. No manual
`AccessibilityInfo.announceForAccessibility()` call is needed on either platform.

On iOS, announcements post after presentation and queue behind existing speech
without moving accessibility focus. Updates to an existing toast announce its
latest content; updates or dismissals before an announcement is posted cancel
the pending content.

On Android, the native toast view announces its content when attached to its
dialog window, including when an update replaces the view. Speech timing and
interruption follow TalkBack's behavior; the iOS queuing and pending-announcement
cancellation behavior does not apply to Android.

The visual duration does not wait for speech to finish. Use transient toasts for
non-critical status messages; essential information and actions should also be
available in the app's main interface.

## Installation

```sh
npm install react-native-super-toast
npx pod-install
```

Run the pod installation step for iOS, then rebuild your native app on each
platform. Installing JavaScript dependencies or refreshing Metro alone does
not add the native module to an existing app binary.

## Setup

Mount `ToastHost` once near the root of the app.

```tsx
import { Button, View } from 'react-native';
import { toast, ToastHost } from 'react-native-super-toast';

export default function App() {
  return (
    <>
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <Button title="Show toast" onPress={() => toast.success('Saved')} />
      </View>
      <ToastHost />
    </>
  );
}
```

## Usage

```tsx
import { toast } from 'react-native-super-toast';

toast('Event has been created');

toast.success('Saved', { description: 'Your changes are live.' });
toast.error('Could not reach the server');
toast.warning('Storage almost full');
toast.info('New version available');
```

### Show a toast above a React Native Modal

Super Toast renders in native windows: dialog windows on Android and an overlay
`UIWindow` on iOS. Toasts can appear above a native modal without moving the
`ToastHost` into that modal or adjusting a React view's `zIndex`.

With `ToastHost` mounted at the app root, use this screen to try it:

```tsx
import { useState } from 'react';
import { Button, Modal, View } from 'react-native';
import { toast } from 'react-native-super-toast';

export function ModalExample() {
  const [visible, setVisible] = useState(false);

  return (
    <View>
      <Button title="Open modal" onPress={() => setVisible(true)} />
      <Modal visible={visible} onRequestClose={() => setVisible(false)}>
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <Button
            title="Show toast above modal"
            onPress={() => toast.success('Saved from the modal')}
          />
          <Button title="Close modal" onPress={() => setVisible(false)} />
        </View>
      </Modal>
    </View>
  );
}
```

### Toasts with bottom sheets

Call `toast()` from a bottom-sheet callback just as you would from any other
screen. Keep a single `ToastHost` near the app root. The
[example app](https://github.com/iNspireXD/react-native-super-toast/tree/main/example)
includes an integration with `@gorhom/bottom-sheet`.

For text inputs inside a sheet, see [keyboard behavior](#keyboard). Bottom and
center toasts avoid the software keyboard automatically.

### Actions

Pressing the action calls `onClick` and dismisses the toast. Pressing cancel
calls `onClick`, then `onDismiss`, and dismisses the toast.

```tsx
toast('Message archived', {
  action: { label: 'Undo', onClick: () => restore() },
  cancel: { label: 'Close', onClick: () => {} },
});
```

### Promises

```tsx
toast.promise(uploadFile(), {
  loading: 'Uploading…',
  success: (file) => `${file.name} uploaded`,
  error: (error) => `Upload failed: ${String(error)}`,
});
```

### Updating, dismissing, and wiggling

Showing a toast with an existing `id` updates that toast in place.

```tsx
const id = toast.loading('Uploading…');
// later
toast.success('Uploaded', { id });

toast.wiggle(id); // draw attention
toast.dismiss(id); // dismiss one
toast.dismiss(); // dismiss all
```

`toast.loading` toasts stay visible until they are updated or dismissed. Pass
`duration: Infinity` to keep any other toast visible.

### Visual presets

Choose a default on the host or override it for one toast.

```tsx
<ToastHost preset="pill" animatedIcons haptic="auto" />
```

```tsx
toast.success('Copied', { preset: 'compact' });
toast('Message archived', { preset: 'snackbar', action: { label: 'Undo', onClick: restore } });
```

| Preset | Appearance |
| --- | --- |
| `default` | Original full-width card |
| `pill` | Rounded, content-sized capsule |
| `compact` | Content-sized card with tighter padding |
| `island` | Expanding black capsule with light text |
| `banner` | Wide card with smaller corners |
| `snackbar` | Dark card at the bottom unless a position is configured |
| `minimal` | Content-sized card with narrow margins and small corners |
| `glass` | Liquid Glass on iOS 26+ with native blur and translucent fallbacks |

Explicit styles take precedence. On portrait iPhones with a tall top safe area,
the foremost top-center island expands around the camera area. A custom top
offset keeps it separate. Other positions and devices use a floating capsule.
This is an in-app presentation and does not create a system Live Activity.
Reuse the toast ID to transition between states. Bars span the content width
and progress updates interpolate from the currently displayed value.

### Progress and partial updates

```tsx
const id = toast.progress('Uploading video', {
  progress: 0,
  progressStyle: 'ring',
  preset: 'island',
});

// In the upload callback
toast.update(id, { progress: 0.65 });
toast.update(id, { description: '65 MB of 100 MB' });

// Once the server confirms completion
toast.update(id, { title: 'Uploaded', variant: 'success', description: undefined });
```

Progress is a fraction clamped to 0–1. Choose `bar`, `ring`, `border`, or `none`
for percentage only. The ring occupies the icon slot. A progress toast stays
visible by default, even at 100%, until you change the variant or dismiss it.

`toast.update(id, patch)` preserves omitted options and callbacks. Changing the
variant clears progress unless the patch supplies it. Updates return the ID, or
`undefined` if the toast is closed or unknown. Progress-only updates change the
native indicator directly without resetting the timer or replaying feedback.

### Repeated messages

```tsx
toast.error('Network unavailable', {
  dedupeKey: 'network',
  duplicateBehavior: 'count',
  duplicateWindow: 3000,
});
```

Matching uses position, variant, title, and description. A `dedupeKey` replaces
the content match within a position. The window starts again on each match.
Explicit IDs, loading states, and progress operations stay independent.

| Behavior | When a matching toast is visible |
| --- | --- |
| `allow` | Create another toast (default) |
| `ignore` | Return the existing ID without extending its display timer |
| `replace` | Reuse the ID and replace content, callbacks, and options |
| `count` | Append ×2, ×3, etc. and refresh the timer |
| `wiggle` | Wiggle the original toast and refresh the timer |

## Advanced usage

### Lifecycle controls

Use `toast.isActive(id)`, `toast.getState(id)`, and `toast.getActive()` to inspect
open cards. `toast.pause(id)` and `toast.resume(id)` control native timers.
Assign `group` to related cards and call `toast.dismissGroup(group)` or
`toast.dismissAll()`. `toast.subscribe(listener)` returns an unsubscribe
function. The per-toast `onClose({ id, reason })` fires once, including when a
card is removed by overflow.

### Delays and queues

Use `delay: 300` to schedule a toast. Dismissing its ID cancels presentation.
Enable `<ToastHost visibleToasts={2} queue={{ enabled: true, maxSize: 10 }} />`
to queue excess cards separately per position. Waiting cards use `priority`
(`high`, `normal`, `low`) then arrival order. The default overflow policy is
`drop-oldest`, with `drop-newest` available. `maxAge` skips stale queued cards
when draining and `minInterval` spaces presentations in milliseconds.

### Promise timing and state options

```tsx
toast.promise(save(), {
  loadingDelay: 250,
  minimumLoadingDuration: 500,
  loading: { title: 'Saving', haptic: false },
  success: (file) => ({ title: 'Saved', description: file.name }),
  error: { title: 'Save failed', action: { label: 'Retry', onClick: retry } },
});
```

Both delays are milliseconds and default to zero. A fast result skips loading.
State-specific options override shared options for that state only.

### Undo and countdowns

`toast.undo('Archived', { onUndo: restore, onExpire: finish })` offers five
seconds to undo. Only a timeout calls `onExpire`. Swiping and explicit dismissal
do not trigger either operation. Use `countdown: 'bar'`, `'ring'`, or `'text'`
on any timed toast. Explicit upload progress takes precedence over a countdown.

### Gestures

Configure `gestures` on a toast or host. Set `pauseOnTouch`, `hapticOnThreshold`,
or `longPressToExpand` to true to opt in. Set `rubberBand` or `swipeToDismiss`
to false to disable either behavior. The `onLongPress` callback leaves the toast open.

Set `onSwipeLeft` or `onSwipeRight` to allow dismissal in both horizontal
directions. The matching callback runs before `onDismiss`. A cancelled swipe
springs back and leaves the toast open.
Pull an expanded stack against its normal dismissal direction to fold it.
This gesture uses rubber-band resistance and is disabled for two-way swipe actions.

### Card motion

Choose `animation="fade"` or `animation={{ enter: 'spring', exit: 'fade', duration: 350 }}`
on the host or override it in a toast. Available names are `slide`, `spring`,
`pop`, `fade`, `drop`, `zoom`, `expand`, `shake`, and `none`. These control the
card independently of icon drawing. Leaving animation unset keeps preset motion.

### Native materials

Use `preset: 'glass'` for regular Liquid Glass on iOS 26+ when built with
the iOS 26 SDK or later. To customize the material on any non-island preset,
set `appearance` on the toast or `ToastHost`.

```tsx
toast.success('Changes saved', {
  preset: 'glass',
  richColors: true,
  appearance: {
    background: 'liquidGlass',
    glassStyle: 'regular',
    interactive: true,
  },
});
```

Choose `'regular'` for readability or `'clear'` for more transparency.
On Liquid Glass, `richColors` tints the surface using the variant icon color.
Set `interactive: true` to enable native touch feedback. Both options default
to off. In the example playground, select **glass** to compare materials.

Older iOS versions and SDKs use system blur. Android uses window blur on
Android 12+ when available and a translucent surface otherwise. Use
`appearance: { background: 'blur', blurIntensity: 60 }` to select blur
even on iOS 26. Intensity controls blur strength up to 100. Zero disables
both effects. Reduce Transparency on iOS forces an opaque background,
and island toasts always keep their solid shell.

### Optional audio

`<ToastHost sounds={{ success: 'chime', error: 'error', info: 'pop', warning: 'alert' }} />`
enables local cues. Use `sound: false` to mute one toast. For a custom cue use
`sound: { file: 'received' }` with received.wav in the iOS app bundle and
Android res/raw. Audio defaults off. Same-variant updates stay quiet.

### Custom renderers

`createToastController(backend, { duration: 3000 })` creates an independent
controller. Implement the exported `ToastBackend` to receive `ResolvedToast`
objects, own presentation and timer behavior, and return native-style events
through `addListener`. Emit `removed` when a card leaves the renderer.
`controller.reset()` clears pending and visible cards without callbacks.
`controller.dispose()` also unregisters the renderer. Use it only on controllers
you own. The package entry point still requires the native module.

### Configured clients and custom variants

```tsx
const connection = createToast({
  defaults: { duration: 2500 },
  variants: { online: { variant: 'success', preset: 'pill' } },
});
connection.show('Connected', { variant: 'online' });
```

Clients share the native host, lifecycle and IDs. Per-call options override the
variant settings, which override client defaults.

### Live updates

`toast.live('ride', { title: 'Arriving', progress: 0.9 })` creates or updates a
persistent in-app activity. Reuse the ID for partial updates. End it with
`toast.success('Arrived', { id: 'ride' })` or `toast.dismiss('ride')`.

### Message notifications

`toast.message('Sam', { avatar: { uri: photoUrl }, description: 'Hello' })`
uses the native image loader and a circular 36-point avatar. Override
`avatarSize` or add a standard toast action to open the conversation.

### Expandable cards

Use `expandedContent: { description: 'More details', action, preset: 'default' }`
to let a tap reveal additional content. Tap again to collapse. Stack expansion
takes precedence on a collapsed deck. The toast keeps its ID and toggling
the details does not repeat presentation haptics or sound.

### Preview in the example app

Open **Toast playground** at the top of the example app. Choose a title,
variant, preset, entrance, cue, countdown and haptics. Preview the native
toast and select the generated TypeScript to copy it. The Interactions section
also demonstrates hold-to-pause, undo, expanding a receipt and live updates.

## Toast options

| Option                                                                                     | Type                                          | Description                                              |
| ------------------------------------------------------------------------------------------ | --------------------------------------------- | -------------------------------------------------------- |
| `animation` | `ToastAnimation` | [Card motion](#card-motion) and duration. |
| `appearance` | `ToastAppearance` | [Background material](#native-materials) and blur. |
| `sound`  | `ToastSound`  | Play a local cue or mute with `false`. |
| `gestures` | `ToastGestures` | Override host [gestures](#gestures). |
| `onLongPress`, `onSwipeLeft`, `onSwipeRight` | `() => void`  | Handle a hold or directional swipe. |
| `delay`, `priority` | `number`, `ToastPriority` | Delay in milliseconds and [queue](#delays-and-queues) priority. |
| `group`  | `string`      | Dismiss related cards with `toast.dismissGroup(group)`. |
| `onClose` | `({ id, reason }) => void` | Called once when the toast closes. |
| `countdown` | `'bar'`, `'ring'`, `'text'`, or `false` | Show remaining time on a timed toast. |
| `expandedContent` | object        | [Details to reveal on tap](#expandable-cards). |
| `preset` | `ToastPreset` | Override the visual preset. |
| `progress`, `progressStyle` | `number`, `ToastProgressStyle` | Progress fraction and indicator. |
| `duplicateBehavior`, `duplicateWindow` | `DuplicateBehavior`, `number` | Duplicate policy and window in milliseconds. |
| `dedupeKey` | `string` | Group messages within one position. |
| `id`                                                                                       | `string \| number`                            | Reuse an id to update a toast.                           |
| `description`                                                                              | `string`                                      | Secondary text.                                          |
| `icon`                                                                                     | `ToastIcon`                                   | Replaces the variant icon.                               |
| `duration`                                                                                 | `number`                                      | Milliseconds, or `Infinity`.                             |
| `position`                                                                                 | `'top-center' \| 'bottom-center' \| 'center'` | Overrides the ToastHost.                                 |
| `dismissible`                                                                              | `boolean`                                     | Allows swipe and close-button dismissal. Default `true`. |
| `closeButton`                                                                              | `boolean`                                     | Shows a close button.                                    |
| `richColors`                                                                               | `boolean`                                     | Tinted background for variants.                          |
| `invert`                                                                                   | `boolean`                                     | Uses the opposite theme.                                 |
| `haptic`                                                                                   | `ToastHaptic`                                 | Overrides the host feedback for this toast.              |
| `animatedIcons`                                                                            | `boolean`                                     | Animate built-in status icons.                          |
| `iconAnimationSpeed`                                                                       | `ToastIconAnimationSpeed`                       | Override the host icon animation speed.                  |
| `action`, `cancel`                                                                         | `{ label, onClick }`                          | Buttons below the text.                                  |
| `onDismiss`, `onAutoClose`                                                                 | `(id) => void`                                | Called when the toast is dismissed or times out.         |
| `onPress`                                                                                  | `() => void`                                  | Called when the toast is pressed.                        |
| `style`, `styles`                                                                          | `ToastViewStyle`, `ToastStyles`               | See [Styling](#styling).                                 |
| `actionButtonStyle`, `actionButtonTextStyle`, `cancelButtonStyle`, `cancelButtonTextStyle` | styles                                        | Button styles.                                           |

## ToastHost props

| Prop                      | Default        | Description                                                                             |
| ------------------------- | -------------- | --------------------------------------------------------------------------------------- |
| `queue`  | Disabled    | [Queue excess cards](#delays-and-queues) by position. |
| `animation` | Preset motion | Default [entrance and exit](#card-motion). |
| `appearance` | Preset style | Default [background material](#native-materials). |
| `sound`, `sounds` | Off         | [Audio cue](#optional-audio) and per-variant overrides. |
| `gestures` | —           | Configure [touch, swipe, and long press](#gestures). |
| `preset` | `'default'` | Visual preset. |
| `progressStyle` | `'bar'` | Default progress indicator. |
| `duplicateBehavior` | `'allow'` | How repeated messages are handled. |
| `duplicateWindow` | `3000` | Sliding match window in milliseconds. |
| `position`                | `'top-center'` | Where toasts appear.                                                                    |
| `theme`                   | `'system'`     | `'light'`, `'dark'`, or `'system'`.                                                     |
| `richColors`              | `false`        | Tinted backgrounds for variants.                                                        |
| `invert`                  | `false`        | Uses the opposite theme.                                                                |
| `closeButton`             | `false`        | Shows a close button on every toast.                                                    |
| `duration`                | `4000`         | Default duration in milliseconds.                                                       |
| `visibleToasts`           | `3`            | Maximum toasts per position. Older toasts are dismissed.                                |
| `gap`                     | `14`           | Space between listed toasts.                                                            |
| `offset`                  | `8`            | Distance from the safe area edge: a number or `{ top, bottom }`. See [Offset](#offset). |
| `swipeToDismissDirection` | `'up'`         | Dismiss direction: `'up'`, `'down'`, `'left'`, or `'right'`.                            |
| `enableStacking`          | `false`        | Collapses toasts into an overlapping deck.                                              |
| `expandOnPress`           | `false`        | Expands a collapsed stack when its front toast is pressed.                              |
| `haptic`                  | `false`        | Default haptic setting.                                                                 |
| `haptics`                 | `undefined`    | Per-variant, action, and dismissal feedback.                                             |
| `animatedIcons`           | `false`        | Animate built-in status icons.                                                          |
| `iconAnimationSpeed`      | `'normal'`     | Speed for animated status icons.                                                        |
| `icons`                   | —              | Replaces the icon for `success`, `error`, `warning`, `info`, or `loading`.              |
| `toastOptions`            | —              | Default styles, including per-variant container styles.                                 |

### Offset

`offset` is measured from the safe area edge a toast is anchored to: down from
the top for `top-center` toasts and up from the bottom for `bottom-center`
toasts. `center` toasts ignore it. While the keyboard is open, `bottom-center`
toasts measure `offset` from the top of the keyboard instead.

Pass a number to use the same distance for both edges, or an object to set each
edge. An omitted edge keeps the default: `8`, or `16` when the device has no
safe area inset on that edge.

```tsx
<ToastHost offset={16} />;

// Keep bottom toasts clear of a tab bar.
<ToastHost offset={{ top: 8, bottom: 80 }} />;
```

### Keyboard

Toasts avoid the software keyboard on both platforms without any setup:

- `bottom-center` toasts sit above the keyboard.
- `center` toasts re-center in the space above the keyboard.
- `top-center` toasts do not move.

Toasts follow the keyboard as it opens, closes, or changes height, and a toast
shown while the keyboard is already open appears above it. This also works when
the input is inside a bottom sheet.

Floating and undocked iPad keyboards do not cover the bottom edge, so toasts
stay in place for them.

## Styling

Toasts are drawn with native views, so styles use a fixed set of keys that
render the same on both platforms:

- `ToastViewStyle`: `backgroundColor`, `borderColor`, `borderWidth`,
  `borderRadius`, `padding`, `paddingHorizontal`, `paddingVertical`
- `ToastTextStyle`: `color`, `fontSize`, `fontFamily`, `fontWeight`,
  `lineHeight`

```tsx
<ToastHost
  toastOptions={{
    style: { borderRadius: 12 },
    titleStyle: { fontFamily: 'Inter' },
    success: { backgroundColor: '#ecfdf3' },
  }}
/>;

toast('Custom', {
  style: { backgroundColor: '#111111' },
  styles: {
    title: { color: '#ffffff' },
    description: { color: '#c8c8c3' },
    icon: { color: '#7ee2a8' },
    closeButtonIcon: { color: '#ffffff' },
  },
});
```

Font families follow React Native's custom font setup. On Android, font files
linked into `assets/fonts` should use the family name as their file name.

## Haptics and animated icons

Enable both features at the host or on an individual toast. Both default to
`false`. Rebuild the native app after upgrading because the native options changed.

```tsx
<ToastHost
  animatedIcons
  iconAnimationSpeed="fast"
  haptic="auto"
  haptics={{ info: false, action: 'medium', dismiss: 'selection' }}
/>
```

```tsx
toast.success('Payment sent', { iconAnimationSpeed: 'slow' });
toast.info('Copied', { haptic: 'soft', animatedIcons: false });
```

With `haptic="auto"`, success, warning, and error use their corresponding
notification feedback. Plain toasts use selection feedback, info uses a light
tap, and loading stays silent. A promise plays feedback when it settles.

- `haptic` accepts `false`, `true` (light tap), `'auto'`, `'selection'`, `'light'`,
  `'medium'`, `'heavy'`, `'soft'`, `'rigid'`, `'success'`, `'warning'`, or `'error'`.
- A toast's `haptic` overrides the host's per-variant `haptics` entry, which
  overrides the host's `haptic`. Set `haptic: false` on a toast to mute it entirely.
- Action and dismissal taps are separately opt-in. With `'auto'`, pressing the
  action gives a medium tap and swiping, closing, or cancelling gives a selection
  tap. Timeouts and programmatic dismissals stay silent.
- Updating the same ID with the same variant skips the icon animation and named
  haptics. The original `true` setting still taps on every update.
- Android uses system feedback effects. Some styles feel alike depending on the
  Android version, hardware, and device settings.

`animatedIcons` traces the circle or triangle, then draws the built-in success,
error, warning, or info mark with a brief bounce. Set `iconAnimationSpeed` on
`ToastHost` or a single toast to choose `'fast'` (600 ms), `'normal'` (1,000 ms,
default), or `'slow'` (1,500 ms). Speed only applies when `animatedIcons` is
enabled. It leaves the toast entrance and display duration unchanged.

The native loading spinner, custom icons, and
close button keep their usual behavior. The effect respects iOS Reduce Motion
and Android's animator duration scale.

## Icons

```tsx
import { fontIcon, toast } from 'react-native-super-toast';

toast('Text icon', { icon: '🎉' });
toast('Image icon', {
  icon: { type: 'image', source: require('./bell.png'), tintColor: '#111' },
});
toast('Font icon', {
  icon: fontIcon({ glyph: 0xe7f4, fontFamily: 'Material Icons' }),
});
```

## Behavior notes

- Toast content is data, not JSX: there is no `toast.custom`, and icons and
  buttons do not accept React elements. This lets both platforms render toasts
  in native windows above modals and bottom sheets.
- Styles are limited to the keys listed in [Styling](#styling).
- Plain `toast()` shows no icon.

## Compatibility

| Environment             | Current scope                                                                                                            |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| iOS and Android         | Native implementations are included for both platforms.                                                                  |
| React Native            | The example app uses React Native 0.85.0 and React 19.2.3. A wider version range has not been established here.          |
| Architecture            | Uses a code-generated TurboModule. Validate other React Native versions and architecture configurations before adopting. |
| Expo Go                 | Cannot load this package's custom native module.                                                                         |
| Expo development builds | A native build containing the module is required; this repository does not include an Expo validation app.               |
| Web                     | No web implementation is included.                                                                                       |

The example app's configured versions are a reference, not a claim that every
older or newer version is supported.

## Troubleshooting

### The SuperToast native module cannot be found

Rebuild the native app after installing the package. On iOS, install pods first.
Fast Refresh and restarting Metro do not rebuild native code. Confirm that you
are running the rebuilt application rather than an older installed binary or
Expo Go.

### Toast settings are not applied

Mount a single `ToastHost` near the app root to provide shared configuration.
Check whether the individual toast call overrides settings such as `position`
or `duration`. You do not need a separate host for each modal or bottom sheet.

### A loading toast stays visible

`toast.loading()` stays visible until updated or dismissed. Reuse its `id` with
`toast.success()` or `toast.error()`, call `toast.dismiss(id)`, or use
`toast.promise()` to follow an asynchronous operation.

### Custom React elements or styles do not render

Toast content is rendered with native views, not arbitrary JSX. Use the
supported [styling options](#styling), [icons](#icons), and action buttons.

For a reproducible native demo, see the
[example app](https://github.com/iNspireXD/react-native-super-toast/tree/main/example).
When [reporting an issue](https://github.com/iNspireXD/react-native-super-toast/issues),
include the package version, React Native version, platform, architecture, and
a minimal reproduction.

## Contributing

- [Development workflow](CONTRIBUTING.md#development-workflow)
- [Sending a pull request](CONTRIBUTING.md#sending-a-pull-request)
- [Code of conduct](CODE_OF_CONDUCT.md)

## License

MIT

---

Made by [Aswin Karki](https://github.com/iNspireXD)
