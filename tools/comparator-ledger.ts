export const COMPARATOR_LEDGER_DATE = "2026-12-25";

export type ComparatorDimension =
  | "web-headless"
  | "styled"
  | "cross-platform"
  | "native-guidance"
  | "accessibility-rule";

export type ComparatorEvidence = "observed" | "documented" | "uncovered";

export type ComparatorCoverage = {
  readonly cell: string;
  readonly evidence: ComparatorEvidence;
  readonly note: string;
};

export type ComparatorLicense = {
  readonly status: "open" | "restricted" | "commercial" | "unverified";
  readonly text: string;
  readonly url: string;
  readonly restriction: string;
};

export type ComparatorEntry = {
  readonly id: string;
  readonly name: string;
  readonly dimension: ComparatorDimension;
  readonly version: string;
  readonly date: string;
  readonly url: string;
  readonly license: ComparatorLicense;
  readonly access: "runnable" | "documentation-only" | "excluded";
  readonly accessReason?: string;
  readonly coverage: ReadonlyArray<ComparatorCoverage>;
};

const mit = (url: string): ComparatorLicense => ({
  status: "open",
  text: "MIT",
  url,
  restriction: "permission and copyright notices must be preserved",
});

const covered = (cell: string, note: string): ComparatorCoverage => ({
  cell,
  evidence: "documented",
  note,
});

const uncovered = (cell: string, note: string): ComparatorCoverage => ({
  cell,
  evidence: "uncovered",
  note,
});

export const COMPARATOR_LEDGER: ReadonlyArray<ComparatorEntry> = [
  {
    id: "react-aria-components",
    name: "React Aria Components Button",
    dimension: "web-headless",
    version: "react-aria-components@1.23.0",
    date: COMPARATOR_LEDGER_DATE,
    url: "https://react-aria.adobe.com/Button",
    license: {
      status: "open",
      text: "Apache-2.0",
      url: "https://github.com/adobe/react-spectrum/blob/main/LICENSE",
      restriction: "permission, license notice and patent terms apply",
    },
    access: "runnable",
    coverage: [
      covered("pending-focus", "isPending keeps the button focusable while otherwise disabled"),
      covered(
        "announcements",
        "pending state changes are announced when the progress indicator stays in the accessibility tree",
      ),
      covered("keyboard", "onPress normalizes mouse, touch and keyboard activation"),
      covered(
        "cancellation",
        "onPressStart, onPressEnd and onPressChange expose press cancellation edges",
      ),
      covered("press-feedback", "the documented pressed state is exposed through data-pressed"),
      uncovered("visual-density", "headless distribution ships no pinned visual treatment"),
      uncovered("bundle-size", "no pinned isolated bundle measurement is published"),
    ],
  },
  {
    id: "base-ui",
    name: "Base UI Button",
    dimension: "web-headless",
    version: "@base-ui/react@1.9.0",
    date: COMPARATOR_LEDGER_DATE,
    url: "https://github.com/mui/base-ui/blob/v1.9.0/docs/src/app/(docs)/react/components/button/page.mdx",
    license: mit("https://github.com/mui/base-ui/blob/master/LICENSE"),
    access: "runnable",
    coverage: [
      covered("pending-focus", "focusableWhenDisabled can keep a loading button focused"),
      covered("keyboard", "the component enforces button semantics and keyboard interaction"),
      uncovered("announcements", "no pending announcement verified"),
      covered(
        "accessible-name",
        "the documentation warns that descendant text changes are unreliable and recommends aria-labelledby",
      ),
      uncovered("visual-density", "headless distribution ships no pinned visual treatment"),
      uncovered("bundle-size", "no pinned isolated bundle measurement is published"),
    ],
  },
  {
    id: "ariakit",
    name: "Ariakit Button",
    dimension: "web-headless",
    version: "@ariakit/react@0.4.45",
    date: COMPARATOR_LEDGER_DATE,
    url: "https://ariakit.org/components/button",
    license: mit("https://github.com/ariakit/ariakit/blob/main/packages/ariakit-react/license"),
    access: "runnable",
    coverage: [
      covered(
        "keyboard",
        "Enter and Space activation is preserved, including for composed non-native elements",
      ),
      covered(
        "pending-focus",
        "accessibleWhenDisabled can keep a disabled button in the focus order",
      ),
      uncovered("announcements", "no pinned loading announcement behavior is documented"),
      uncovered("visual-density", "headless distribution ships no pinned visual treatment"),
      uncovered("bundle-size", "no pinned isolated bundle measurement is published"),
    ],
  },
  {
    id: "kobalte",
    name: "Kobalte Button",
    dimension: "web-headless",
    version: "@kobalte/core@2.1.2",
    date: COMPARATOR_LEDGER_DATE,
    url: "https://kobalte.dev/docs/core/components/button",
    license: mit("https://github.com/kobaltedev/kobalte/blob/main/LICENSE.md"),
    access: "documentation-only",
    accessReason:
      "Solid implementation; behavior is a primary-source reference but not runnable in the React candidate harness",
    coverage: [
      covered("keyboard", "the button documentation states native-button keyboard behavior"),
      uncovered(
        "pending-focus",
        "no pinned pending-focus behavior was found in the public Button documentation",
      ),
      uncovered("visual-density", "headless distribution ships no pinned visual treatment"),
    ],
  },
  {
    id: "reka-ui",
    name: "Reka UI Primitive",
    dimension: "web-headless",
    version: "reka-ui@2.12.0",
    date: COMPARATOR_LEDGER_DATE,
    url: "https://reka-ui.com/docs/utilities/primitive",
    license: mit("https://github.com/unovue/reka-ui/blob/v2/LICENSE"),
    access: "documentation-only",
    accessReason:
      "Vue implementation; behavior is a primary-source reference but not runnable in the React candidate harness",
    coverage: [
      covered(
        "keyboard",
        "Primitive can render a native button; unsafe non-button values are not treated as native buttons",
      ),
      uncovered(
        "pending-focus",
        "Reka UI has no standalone Button document; no pinned pending-focus behavior was found in the Primitive documentation",
      ),
      uncovered("visual-density", "headless distribution ships no pinned visual treatment"),
    ],
  },
  {
    id: "bits-ui",
    name: "Bits UI Button",
    dimension: "web-headless",
    version: "bits-ui@2.24.3",
    date: COMPARATOR_LEDGER_DATE,
    url: "https://bits-ui.com/docs/components/button",
    license: mit("https://github.com/huntabyte/bits-ui/blob/main/LICENSE"),
    access: "documentation-only",
    accessReason:
      "Svelte implementation; behavior is a primary-source reference but not runnable in the React candidate harness",
    coverage: [
      covered("keyboard", "the primitive preserves native button activation"),
      uncovered(
        "pending-focus",
        "no pinned pending-focus behavior was found in the public Button documentation",
      ),
      uncovered("visual-density", "headless distribution ships no pinned visual treatment"),
    ],
  },
  {
    id: "primer-react",
    name: "Primer React Button",
    dimension: "styled",
    version: "@primer/react@38.50.0",
    date: COMPARATOR_LEDGER_DATE,
    url: "https://primer.style/product/components/button/",
    license: mit("https://github.com/primer/react/blob/main/LICENSE"),
    access: "runnable",
    coverage: [
      covered("visual-density", "documented variant, size, icon and loading treatments"),
      covered("press-feedback", "documented state visuals cover hover, active, focus and disabled"),
      covered("pending-focus", "loading sets aria-disabled and preserves focus automatically"),
      covered(
        "announcements",
        "the documented loading markup uses a visually hidden Loading description",
      ),
      uncovered("ios-render", "web-only styled comparator"),
      uncovered("android-render", "web-only styled comparator"),
    ],
  },
  {
    id: "carbon",
    name: "Carbon Button",
    dimension: "styled",
    version: "@carbon/react@1.123.0",
    date: COMPARATOR_LEDGER_DATE,
    url: "https://www.carbondesignsystem.com/building-blocks/core/components/button/guidelines",
    license: {
      status: "open",
      text: "Apache-2.0",
      url: "https://github.com/carbon-design-system/carbon/blob/main/LICENSE",
      restriction: "permission, license notice and patent terms apply",
    },
    access: "runnable",
    coverage: [
      covered(
        "long-text",
        "guidance says an overlong label should wrap to a second line rather than truncate",
      ),
      covered("visual-density", "documented emphasis, size and full-span button guidance"),
      uncovered(
        "pending-focus",
        "no pinned pending-focus behavior was found in the public Button guidance",
      ),
      uncovered("ios-render", "web-only styled comparator"),
      uncovered("android-render", "web-only styled comparator"),
    ],
  },
  {
    id: "radix-themes",
    name: "Radix Themes Button",
    dimension: "styled",
    version: "@radix-ui/themes@3.3.0",
    date: COMPARATOR_LEDGER_DATE,
    url: "https://www.radix-ui.com/themes/docs/components/button",
    license: mit("https://github.com/radix-ui/themes/blob/main/LICENSE"),
    access: "runnable",
    coverage: [
      covered("visual-density", "documented variant, radius, size, icon and loading treatments"),
      uncovered("pending-focus", "public guidance does not pin focus retention while loading"),
      uncovered("ios-render", "web-only styled comparator"),
      uncovered("android-render", "web-only styled comparator"),
    ],
  },
  {
    id: "mui-material",
    name: "Material UI Button",
    dimension: "styled",
    version: "@mui/material@9.6.0",
    date: COMPARATOR_LEDGER_DATE,
    url: "https://mui.com/material-ui/react-button/",
    license: mit("https://github.com/mui/material-ui/blob/master/LICENSE"),
    access: "runnable",
    coverage: [
      covered("visual-density", "documented variant, size, color, icon and loading treatments"),
      covered("target-size", "Material density and touch-target guidance is documented"),
      uncovered("pending-focus", "public guidance does not pin focus retention while loading"),
      uncovered("ios-render", "web-only styled comparator"),
      uncovered("android-render", "web-only styled comparator"),
    ],
  },
  {
    id: "ant-design",
    name: "Ant Design Button",
    dimension: "styled",
    version: "antd@6.7.5",
    date: COMPARATOR_LEDGER_DATE,
    url: "https://ant.design/components/button/",
    license: mit("https://github.com/ant-design/ant-design/blob/master/LICENSE"),
    access: "runnable",
    coverage: [
      covered(
        "visual-density",
        "documented variant, size, danger, icon, loading and block treatments",
      ),
      uncovered("pending-focus", "public guidance does not pin focus retention while loading"),
      uncovered("ios-render", "web-only styled comparator"),
      uncovered("android-render", "web-only styled comparator"),
    ],
  },
  {
    id: "heroui",
    name: "HeroUI Button",
    dimension: "styled",
    version: "@heroui/react@3.2.9",
    date: COMPARATOR_LEDGER_DATE,
    url: "https://heroui.com/docs/components/button",
    license: {
      status: "open",
      text: "Apache-2.0",
      url: "https://github.com/heroui-inc/heroui/blob/v3/LICENSE",
      restriction: "permission, license notice and patent terms apply",
    },
    access: "runnable",
    coverage: [
      covered(
        "visual-density",
        "documented variant, color, radius, size, icon and loading treatments",
      ),
      uncovered("pending-focus", "public guidance does not pin focus retention while loading"),
      uncovered("ios-render", "web-only styled comparator"),
      uncovered("android-render", "web-only styled comparator"),
    ],
  },
  {
    id: "daisyui",
    name: "daisyUI Button",
    dimension: "styled",
    version: "daisyui@5.8.3",
    date: COMPARATOR_LEDGER_DATE,
    url: "https://daisyui.com/components/button/",
    license: mit("https://github.com/saadeghi/daisyui/blob/master/LICENSE"),
    access: "runnable",
    coverage: [
      covered("visual-density", "documented color, style, size, shape, icon and loading classes"),
      uncovered("pending-focus", "CSS-only comparator has no pending-focus behavior"),
      uncovered(
        "announcements",
        "CSS-only comparator has no assistive-technology announcement behavior",
      ),
      uncovered(
        "keyboard",
        "CSS-only comparator relies on the host element and does not add behavior",
      ),
    ],
  },
  {
    id: "tamagui",
    name: "Tamagui Button",
    dimension: "cross-platform",
    version: "tamagui@3.3.3",
    date: COMPARATOR_LEDGER_DATE,
    url: "https://tamagui.dev/ui/button",
    license: mit("https://github.com/tamagui/tamagui/blob/main/LICENSE"),
    access: "runnable",
    coverage: [
      covered(
        "visual-density",
        "documented cross-platform variant, size, icon and theme treatments",
      ),
      covered("target-size", "size tokens are part of the cross-platform API"),
      uncovered("ios-render", "no pinned slow-validation dialog render is published"),
      uncovered("android-render", "no pinned slow-validation dialog render is published"),
      uncovered("announcements", "no pinned loading announcement behavior is documented"),
    ],
  },
  {
    id: "react-native-paper",
    name: "React Native Paper Button",
    dimension: "cross-platform",
    version: "react-native-paper@5.15.5",
    date: COMPARATOR_LEDGER_DATE,
    url: "https://oss.callstack.com/react-native-paper/docs/components/Button/Button",
    license: mit("https://github.com/callstack/react-native-paper/blob/main/LICENSE.md"),
    access: "runnable",
    coverage: [
      covered(
        "visual-density",
        "documented Material mode, color, icon, loading and compact treatments",
      ),
      covered(
        "target-size",
        "hitSlop and contentStyle sizing are documented for the native control",
      ),
      uncovered("ios-render", "no pinned slow-validation dialog render is published"),
      uncovered("android-render", "no pinned slow-validation dialog render is published"),
      uncovered("pending-focus", "no pinned pending-focus behavior is documented"),
    ],
  },
  {
    id: "apple-hig-buttons",
    name: "Apple Human Interface Guidelines: Buttons",
    dimension: "native-guidance",
    version: "2026-12-25 web edition",
    date: COMPARATOR_LEDGER_DATE,
    url: "https://developer.apple.com/design/human-interface-guidelines/buttons",
    license: {
      status: "restricted",
      text: "Apple web content terms; no component source grant",
      url: "https://www.apple.com/legal/internet-services/terms/site.html",
      restriction: "guidance may inform the design but assets and text are not copied",
    },
    access: "documentation-only",
    accessReason: "native design guidance, not a runnable component library",
    coverage: [
      covered(
        "target-size",
        "Apple guidance requires comfortable touch targets; the project floor is 44 pt",
      ),
      covered("visual-density", "platform button roles and prominence are documented"),
      uncovered("ios-render", "guidance is not a runnable SwiftUI candidate in this repository"),
      uncovered("announcements", "no pinned slow-validation VoiceOver transcript is published"),
    ],
  },
  {
    id: "material-3-buttons",
    name: "Material 3 Buttons",
    dimension: "native-guidance",
    version: "2026-12-25 web edition",
    date: COMPARATOR_LEDGER_DATE,
    url: "https://m3.material.io/components/buttons/overview",
    license: {
      status: "restricted",
      text: "Google web content terms; no component source grant in the guidance page",
      url: "https://policies.google.com/terms",
      restriction: "guidance may inform the design but assets and text are not copied",
    },
    access: "documentation-only",
    accessReason: "native design guidance, not a runnable Compose candidate in this repository",
    coverage: [
      covered("target-size", "Material guidance uses 48 dp touch targets"),
      covered("visual-density", "button emphasis, shape and icon usage are documented"),
      uncovered(
        "android-render",
        "guidance is not a runnable Compose candidate in this repository",
      ),
      uncovered("announcements", "no pinned slow-validation TalkBack transcript is published"),
    ],
  },
  {
    id: "react-native-accessibility",
    name: "React Native accessibility APIs",
    dimension: "native-guidance",
    version: "react-native@0.88.1 documentation",
    date: COMPARATOR_LEDGER_DATE,
    url: "https://reactnative.dev/docs/0.88/accessibility",
    license: {
      status: "open",
      text: "CC BY 4.0",
      url: "https://github.com/react/react-native-website/blob/main/LICENSE-docs",
      restriction:
        "attribution applies to copied text; the guidance informs implementation without copying",
    },
    access: "documentation-only",
    accessReason: "platform API guidance, not a competitive button implementation",
    coverage: [
      covered(
        "announcements",
        "accessibilityState.busy is the documented native channel for an element that is busy",
      ),
      uncovered(
        "pending-focus",
        "no pinned focus transition for a control that becomes disabled is documented",
      ),
      uncovered("ios-render", "API guidance is not a rendered button candidate"),
      uncovered("android-render", "API guidance is not a rendered button candidate"),
    ],
  },
  {
    id: "apg-button",
    name: "WAI-ARIA Authoring Practices Button Pattern",
    dimension: "accessibility-rule",
    version: "2026-12-25 web edition",
    date: COMPARATOR_LEDGER_DATE,
    url: "https://www.w3.org/WAI/ARIA/apg/patterns/button/",
    license: {
      status: "open",
      text: "W3C document license",
      url: "https://www.w3.org/copyright/document-license/",
      restriction: "document license attribution and derivative terms apply",
    },
    access: "documentation-only",
    accessReason: "normative interaction floor, not a visual or implementation comparator",
    coverage: [
      covered("keyboard", "Space and Enter activation requirements are documented"),
      covered("accessible-name", "button naming requirements are documented"),
      uncovered("visual-density", "the pattern does not prescribe visual design"),
    ],
  },
  {
    id: "wcag-target-size",
    name: "WCAG 2.2 Success Criterion 2.5.8 Target Size (Minimum)",
    dimension: "accessibility-rule",
    version: "WCAG 2.2",
    date: COMPARATOR_LEDGER_DATE,
    url: "https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html",
    license: {
      status: "open",
      text: "W3C document license",
      url: "https://www.w3.org/copyright/document-license/",
      restriction: "document license attribution and derivative terms apply",
    },
    access: "documentation-only",
    accessReason: "normative floor, not a competitive implementation",
    coverage: [
      covered("target-size", "24 by 24 CSS pixel minimum with documented exceptions"),
      uncovered("ios-render", "web success criterion does not measure native platform geometry"),
      uncovered(
        "android-render",
        "web success criterion does not measure native platform geometry",
      ),
    ],
  },
  {
    id: "wcag-focus-not-obscured",
    name: "WCAG 2.2 Success Criterion 2.4.11 Focus Not Obscured (Minimum)",
    dimension: "accessibility-rule",
    version: "WCAG 2.2",
    date: COMPARATOR_LEDGER_DATE,
    url: "https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html",
    license: {
      status: "open",
      text: "W3C document license",
      url: "https://www.w3.org/copyright/document-license/",
      restriction: "document license attribution and derivative terms apply",
    },
    access: "documentation-only",
    accessReason: "normative floor, not a competitive implementation",
    coverage: [
      covered(
        "pending-focus",
        "a focused control must not be fully hidden by author-created content",
      ),
      uncovered("announcements", "the criterion does not cover speech output"),
    ],
  },
  {
    id: "shopify-polaris",
    name: "Shopify Polaris Button",
    dimension: "styled",
    version: "@shopify/polaris@13.9.5",
    date: COMPARATOR_LEDGER_DATE,
    url: "https://github.com/Shopify/polaris-react-archive/blob/main/polaris.shopify.com/content/components/actions/button.mdx",
    license: {
      status: "restricted",
      text: "Shopify Polaris license",
      url: "https://github.com/Shopify/polaris-react-archive/blob/main/LICENSE.md",
      restriction:
        "use is limited to applications that integrate or interoperate with Shopify software or are dissimilar and visually distinct from Shopify products",
    },
    access: "documentation-only",
    accessReason:
      "the license restriction is incompatible with copying implementation or visual assets into this MIT library",
    coverage: [
      covered(
        "visual-density",
        "the archived documentation source shows hierarchy, tone, size, icon, loading and disclosure treatments",
      ),
      uncovered("pending-focus", "no license-clean runnable observation is available"),
      uncovered("announcements", "no license-clean runnable observation is available"),
    ],
  },
  {
    id: "primevue",
    name: "PrimeVue Button",
    dimension: "styled",
    version: "primevue@5.0.6",
    date: COMPARATOR_LEDGER_DATE,
    url: "https://primevue.dev/button/",
    license: {
      status: "commercial",
      text: "PrimeUI community or commercial license with license-key enforcement",
      url: "https://primeui.dev/licenses",
      restriction:
        "the primevue@5.0.6 tarball requires community eligibility or a paid per-developer license, forbids reverse-engineering, extraction, redistribution as a component library and OEM use without a separate license",
    },
    access: "documentation-only",
    accessReason:
      "Vue implementation with a restricted v5 license; public documentation may inform behavior, but no code or assets are copied and it is not runnable in the React candidate harness",
    coverage: [
      covered(
        "visual-density",
        "documented severity, size, icon, loading, raised, rounded and text treatments",
      ),
      uncovered(
        "pending-focus",
        "no pinned pending-focus behavior was found in the public Button documentation",
      ),
      uncovered(
        "announcements",
        "no pinned loading announcement behavior was found in the public Button documentation",
      ),
    ],
  },
  {
    id: "tailwind-plus",
    name: "Tailwind Plus Buttons",
    dimension: "styled",
    version: "2026-12-25 access check",
    date: COMPARATOR_LEDGER_DATE,
    url: "https://tailwindcss.com/plus",
    license: {
      status: "commercial",
      text: "Tailwind Plus commercial license; exact terms are behind account access",
      url: "https://tailwindcss.com/plus/license",
      restriction:
        "public purchase terms forbid redistributing components or derivatives as a UI library; the full license text was not accessible without an account",
    },
    access: "excluded",
    accessReason:
      "commercial redistribution terms and login-restricted license text prevent license-clean reuse; public marketing pages are not treated as component evidence",
    coverage: [
      uncovered(
        "visual-density",
        "license-clean pinned captures are unavailable without a paid account",
      ),
      uncovered("pending-focus", "no license-clean runnable observation is available"),
      uncovered("announcements", "no license-clean runnable observation is available"),
    ],
  },
  {
    id: "vercel-geist",
    name: "Vercel Geist Button",
    dimension: "styled",
    version: "2026-12-25 web edition",
    date: COMPARATOR_LEDGER_DATE,
    url: "https://vercel.com/geist/button",
    license: {
      status: "restricted",
      text: "component library unpublished; Geist font files are OFL-1.1 but no component reuse grant is published",
      url: "https://github.com/vercel/geist-font/blob/main/LICENSE.txt",
      restriction:
        "public documentation may inform the design; component code and visual assets are not copied",
    },
    access: "documentation-only",
    accessReason: "the component implementation is not published as a reusable library",
    coverage: [
      covered(
        "visual-density",
        "public documentation shows type, size, shape, prefix, suffix, loading and disabled treatments",
      ),
      covered(
        "pending-focus",
        "documentation recommends passing loading so the button stays focusable and announces busy state",
      ),
      uncovered("announcements", "no license-clean runnable speech transcript is available"),
    ],
  },
];
