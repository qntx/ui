# Android D2 evidence — platform control or own view, by rule

Repeat of the S3-native D2 test on Android: the six controls via `@expo/ui` 58.1.0 Jetpack Compose
(true-sheet 4.1.0 for the sheet), in the S3 QNTX and Meowl brands, light and dark, accent tint
applied through the props each component exposes (QNTX ink #171717 light / #ffffff dark, Meowl green
#007e3f light / #00773b dark).

Environment: emulator `d2_api36`, system image `android-36;google_apis;arm64-v8a` (API 36), Android
emulator 37.3.10, booted headless (`-no-window -no-audio -gpu host`). App: S3 spike dev build
`dev.qntx.s3spike`, Expo SDK 58 / RN 0.88.1, new arch enabled, debug APK with Metro 8098.
Specimens: `s3spike://specimen/d2-<control>?brand=<qntx|meowl>&theme=<light|dark>`, one control per
screen, open states driven by timers; shots via `adb exec-out screencap -p`.

Timings: system-image download 1.87 GB ≈ 35 min at 1–2 MB/s (sdkmanager failed repeatedly with TLS
handshake errors — direct `curl -C -` used instead); first Gradle debug build ≈ 30 min
(`org.gradle.workers.max=2`, `-Xmx3g`); emulator boot to `sys.boot_completed` ≈ 18 s; APK install
≈ 2 s; 24 screenshots ≈ 5 min.

## The table (same shape as the iOS table in RFC §D2)

| Control          | Platform control tested                                      | Brand that applies                                                                                                                                        | Brand that cannot apply                                                                                                                                                                 | Events                                                                      | Verdict                                                                                                                                                                                                |
| ---------------- | ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Switch           | Compose `Switch` (M3)                                        | accent tint on track/thumb/border incl. disabled (full `colors` object), light and dark                                                                   | size, density (fixed M3 geometry)                                                                                                                                                       | `value`/`onValueChange`                                                     | platform (P1–P3 hold; invalid is shown by `Field`)                                                                                                                                                     |
| SegmentedControl | Compose `SingleChoiceSegmentedButtonRow` + `SegmentedButton` | accent: `activeContainerColor`/`activeContentColor` tint fully works — ink and green both apply, unlike iOS                                               | radius/track shape (fixed M3 outlined connected group), density, the mandatory selected-check icon; the direction-B track+thumb look cannot be shown                                    | per-button `onClick` (no single `value`/`onValueChange`, trivially adapted) | own view (O1/O2: the design language's track+thumb pill and per-direction radius cannot be shown; cross-platform consistency in composed screens) — note the iOS blocker (no tint) does NOT exist here |
| Select           | Compose `ExposedDropdownMenuBox`                             | menu `containerColor`; items are composable content                                                                                                       | trigger look: it is an M3 text field — height, radius, density fixed; popup width follows the narrow anchor (see sheet — items wrap); no invalid on trigger without the M3 error chrome | `expanded` + `onExpandedChange` — open/close events EXIST, unlike iOS       | own view (O1: trigger cannot carry the brand's field look) — but P3 passes on Android, so the web API parity problem is iOS-only                                                                       |
| Date picker      | Compose `DatePickerDialog`                                   | accent inside the dialog: `color` tints selected day, headline, buttons (ink black/white and green confirmed); huge `elementColors` object for every part | trigger is not part of the control (dialog only); density/calendar geometry fixed                                                                                                       | `onDateSelected`, confirm/dismiss callbacks                                 | platform (P1 strong; invalid through `Field`)                                                                                                                                                          |
| Menu             | Compose `DropdownMenu`                                       | accent not applicable to surface but `color` + `cornerRadius` props exist; actions fully composable                                                       | M3 default surface/elevation/Shape; trigger button renders untinted M3 blue-violet unless separately themed (visible in every menu tile)                                                | `expanded`/`onDismissRequest` + per-item `onClick`                          | platform (P1–P3 hold for action menus)                                                                                                                                                                 |
| Sheet            | true-sheet 4.1.0 (Android)                                   | platform chrome, fully themed content                                                                                                                     | grabber and detent motion are the system's                                                                                                                                              | `open`/`onOpenChange` (present/dismiss by name)                             | platform                                                                                                                                                                                               |

No platform control shows an invalid state that matches the design language; as on iOS, every invalid
state in v2 is drawn by `Field` around the control.

## Evidence

- `android-d2-sheet.png` — rows: the six controls; columns: QNTX light, QNTX dark, Meowl light,
  Meowl dark. Everything above is visible there: accent tinting on switch/segmented/date, the
  untinted M3 blue-violet menu trigger, the narrow select popup wrapping its items, the true-sheet
  grabber and scrim.
- Individual shots (the ones that matter for the verdicts): `switch-qntx-light.png`,
  `switch-meowl-dark.png`, `segmented-qntx-light.png`, `segmented-meowl-dark.png`,
  `select-qntx-light.png`, `date-meowl-dark.png`, `menu-qntx-dark.png`, `sheet-qntx-light.png`.
  The full 24-shot set (6 controls × 2 brands × 2 themes) stays in lane-work at
  `spikes/../research/android-d2/out/`.

## Problems met

1. sdkmanager could not download the system image (repeated "Remote host terminated the handshake"
   and zip channel errors) — worked around with direct `curl -C -` from dl.google.com.
2. First Gradle build failed resolving `foojay-resolver-convention` — transient network flake,
   succeeded on retry with no changes.
3. Compose views inside `Host` render nothing and show "A Jetpack Compose view … must b…" when an
   ordinary RN `View` sits between `Host` and the compose component — every compose control needs to
   be a direct child of its own `Host`.
4. Raw strings inside slot components (`SegmentedButton.Label`, `DropdownMenuItem.Text`) throw
   "Text strings must be rendered within a <Text> component" — slots must contain the compose `Text`
   component, not raw strings.
5. adb shell eats `&` in deep-link URLs (device shell re-parses the command) — theme params silently
   never arrived until the ampersand was escaped (`\&`); same-specimen light/dark pairs were
   byte-identical before the fix.
6. true-sheet content in dark themes renders dark-on-dark-ish text in the sheet body: the sheet
   presents into its own native window and the uniwind theme context does not propagate into it —
   theming inside sheets needs explicit color passing on Android (does not affect the verdict:
   content is ours to theme either way).
7. The Compose `Host` has `seedColor`/`colorOverrides` (Material You palette generation) — dynamic
   colour is OFF by default; every compose control otherwise renders M3 default blue-violet
   (visible on the untinted menu trigger button in the sheet).
