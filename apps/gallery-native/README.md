# Native specimen gallery

This private Expo app opens one state from the [generated registry](../../packages/ui/src/gallery/specimens.gen.ts).
Open `qntxgallery://specimen/actions/Button/Variants?theme=light` on a device with
`org.qntx.gallery` installed. The group, component and state must match exactly and support
the device platform. The optional theme is `light` (default) or `dark`. Unknown links show
“Unknown specimen” without a readiness marker. Each route change remounts the specimen.
The app stores no route or account data.

## Run from the repository root

```sh
bun install --frozen-lockfile
bunx vp test tests/native-runtime/gallery/cases.test.ts
GALLERY_PLATFORM=ios bun run check --only native-gallery
GALLERY_PLATFORM=android bun run check --only native-gallery
bun run check
```

The gate builds UI dependencies, checks both app targets and validates the complete
[golden inventory](../../tests/native-runtime/gallery/goldens). A platform run also needs
Maestro CLI 2.14.0 and the matching toolchain from [CI](../../.github/workflows/ci.yml).

- iOS uses Xcode 26.5, CocoaPods and an iPhone 17 simulator running iOS 26.5.
- Android uses the SDK command-line tools, KVM, a Pixel 6 API 35 Google APIs x86_64
  image and SwiftShader. Leave emulator port 5554 free.

The runner creates its own device, builds the release app once, cold-starts each link
and removes the device. It needs no Metro server, physical device or signing credentials.
The neutral theme, local media, layout and case identity must be ready within 60 seconds.
The runner checks the visible Maestro hierarchy, including the sheet window. It keeps
ordered labels, text, values and control states. Keep the native role and state unit tests
because Maestro omits traits. Screenshots must have equal dimensions and zero changed
pixels at the [shared threshold](../../tests/visual/threshold.ts) outside measured motion
masks. A failed case does not stop later captures.

## Review a change

Pull requests select changed native states from the merge base. A manual CI run selects
all states. Each job has 120 minutes. Local captures are diagnostic only. Download both
artifacts for the exact reviewed head into an empty directory.

```sh
gh run download "$RUN_ID" -n native-gallery-ios -D review/ios
gh run download "$RUN_ID" -n native-gallery-android -D review/android
```

Inspect the case logs, raw images, diffs and paired JSON in each artifact's
`native-gallery` directory. For `overlays/Sheet/Scoped`, compare the light-root capture
with the dark-root image under `dark/`. The card, body and footer must all remain dark.
Reject missing controls, readiness failures and error screens. Copy only reviewed pairs
from `native-gallery/goldens/<platform>/` into `tests/native-runtime/gallery/goldens/<platform>/`
with the same paths. Remove obsolete pairs when removing a state. Never promote local output.

Commit the pairs, then verify two complete hosted runs of that same commit on both
platforms without replacing the baselines. Record counts, timings and independent image
review on the pull request. These are regression checks. They do not approve a component
design or replace the [packed native runtime proof](../../CONTRIBUTING.md#native-runtime-proof).
