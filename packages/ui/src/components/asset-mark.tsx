import type { ReactElement } from "react";

import type { LogoData } from "../generated/asset-logos.gen";
import { Icon } from "../primitives/icon";
import { LogoShape } from "../primitives/logo-shape";
import { Text } from "../primitives/text";
import { View } from "../primitives/view";
import { useCn } from "../provider/ui-hooks";

/** How far the asset is trusted: the shape says it before any text does. */
export type AssetMarkTrust = "trusted" | "unverified" | "spam";

/** The network an asset sits on, drawn as a corner badge when it is not that network's own coin. */
export type AssetMarkNetwork = {
  /** The network's mark; undefined draws its initial. */
  readonly logo: LogoData | undefined;
  readonly name: string;
  readonly testnet: boolean;
};

export type AssetMarkProps = {
  /** The asset's symbol — the initials when there is no logo. */
  symbol: string;
  /** Only ever set for trusted assets; unverified and spam marks never show a logo. */
  logo?: LogoData | undefined;
  trust: AssetMarkTrust;
  network?: AssetMarkNetwork | undefined;
  /** The face the mark sits on, so the badge ring cuts it out of the logo beneath. */
  on?: "card" | "surface" | undefined;
  /** `md` is the 40pt list mark; `sm` is the 24pt chip mark without a network badge. */
  size?: "md" | "sm" | undefined;
  loading?: boolean | undefined;
  testID?: string | undefined;
};

function initials(symbol: string): string {
  const letters = symbol.replaceAll(/[^\p{L}\p{N}]/gu, "").toUpperCase();
  const first = /^.{1,2}/u.exec(letters)?.[0];
  return first ?? "?";
}

export type NetworkMarkProps = {
  /** The network's mark; undefined draws its initial. */
  readonly logo?: LogoData | undefined;
  readonly name: string;
};

/** The 20pt network mark used inside detail rows. */
export function NetworkMark({ logo, name }: NetworkMarkProps): ReactElement {
  if (logo !== undefined) {
    return <LogoShape logo={logo} px={20} />;
  }
  return (
    <View className="bg-shade size-5 items-center justify-center rounded-full">
      <Text className="text-ink-secondary text-xs font-semibold" maxFontSizeMultiplier={1}>
        {name.slice(0, 1)}
      </Text>
    </View>
  );
}

/**
 * The 40pt asset mark: trusted assets are round (their logo, or initials on `shade`), unverified
 * assets are a neutral rounded square, spam adds a danger badge and never shows a logo. A network
 * badge sits in the trailing bottom corner; testnets ring it in `warning`.
 */
export function AssetMark({
  symbol,
  logo,
  trust,
  network,
  on = "card",
  size = "md",
  loading = false,
  testID,
}: AssetMarkProps): ReactElement {
  const cn = useCn();
  const ring = on === "card" ? "border-card" : "border-surface";
  const small = size === "sm";
  const markClass = small ? "size-6" : "size-10";
  if (loading) {
    return <View className={cn("bg-shade rounded-full", markClass)} testID={testID} />;
  }
  const shownLogo = trust === "trusted" ? logo : undefined;
  return (
    <View className={markClass} testID={testID}>
      {shownLogo === undefined ? (
        <View
          className={cn(
            "bg-shade items-center justify-center",
            markClass,
            trust === "trusted" ? "rounded-full" : "border-line rounded-md border",
          )}
        >
          <Text
            className={cn("text-ink-secondary font-semibold", small ? "text-2xs" : "text-xs")}
            maxFontSizeMultiplier={1}
          >
            {initials(symbol)}
          </Text>
        </View>
      ) : (
        <LogoShape logo={shownLogo} px={small ? 24 : 40} />
      )}
      {trust === "spam" ? (
        <View
          className={cn(
            "bg-danger absolute -inset-e-1 -top-1 size-4 items-center justify-center rounded-full border-2",
            ring,
          )}
          testID={testID === undefined ? undefined : `${testID}-spam`}
        >
          <Icon name="warning" size="badge" className="text-on-danger" />
        </View>
      ) : undefined}
      {network === undefined || small ? undefined : (
        <View
          className={cn(
            "bg-surface absolute -inset-e-0.5 -bottom-0.5 size-4 items-center justify-center overflow-hidden rounded-full border-2",
            network.testnet ? "border-warning" : ring,
          )}
          testID={testID === undefined ? undefined : `${testID}-network`}
        >
          {network.logo === undefined ? (
            <Text className="text-ink-secondary text-2xs font-bold" maxFontSizeMultiplier={1}>
              {initials(network.name).slice(0, 1)}
            </Text>
          ) : (
            <LogoShape logo={network.logo} px={network.logo.badgePx ?? 12} />
          )}
        </View>
      )}
    </View>
  );
}
