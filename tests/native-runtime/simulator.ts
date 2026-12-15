export const RUNTIME_SIMULATOR_NAME = "qntx-ui-runtime";

type SimctlDevice = {
  readonly udid: string;
  readonly name: string;
  readonly state?: string;
  readonly isAvailable?: boolean;
};

type SimctlRuntime = {
  readonly identifier: string;
  readonly name: string;
  readonly version?: string;
  readonly isAvailable?: boolean;
  readonly supportedDeviceTypes?: ReadonlyArray<{
    readonly identifier: string;
    readonly name: string;
    readonly productFamily?: string;
  }>;
};

export type SimctlList = {
  readonly devices: Record<string, SimctlDevice[]>;
  readonly runtimes: SimctlRuntime[];
};

export type SimulatorPlan =
  | { readonly action: "use"; readonly udid: string; readonly name: string }
  | {
      readonly action: "create";
      readonly name: string;
      readonly deviceType: string;
      readonly deviceTypeName: string;
      readonly runtime: string;
      readonly runtimeName: string;
    };

const versionParts = (version: string | undefined): number[] =>
  (version ?? "0").split(".").map((part) => Number(part) || 0);

const compareVersions = (left: string | undefined, right: string | undefined): number => {
  const a = versionParts(left);
  const b = versionParts(right);
  for (let index = 0; index < Math.max(a.length, b.length); index++) {
    const difference = (a[index] ?? 0) - (b[index] ?? 0);
    if (difference !== 0) {
      return difference;
    }
  }
  return 0;
};

/** Selects the harness-owned simulator, or the create arguments when it does not exist yet. */
export function chooseSimulatorPlan(list: SimctlList, override?: string): SimulatorPlan {
  const devices = Object.values(list.devices).flat();
  if (override !== undefined) {
    const selected = devices.find((device) => device.udid === override);
    if (selected === undefined) {
      throw new Error(`QNTX_UI_SIMULATOR_UDID ${override} is not a known simulator`);
    }
    return { action: "use", udid: selected.udid, name: selected.name };
  }
  const existing = devices.find(
    (device) => device.name === RUNTIME_SIMULATOR_NAME && device.isAvailable !== false,
  );
  if (existing !== undefined) {
    return { action: "use", udid: existing.udid, name: existing.name };
  }
  const runtimes = list.runtimes
    .filter(
      (runtime) => runtime.isAvailable === true && runtime.identifier.includes(".SimRuntime.iOS-"),
    )
    .toSorted((left, right) => compareVersions(right.version, left.version));
  for (const runtime of runtimes) {
    const deviceType = runtime.supportedDeviceTypes?.find(
      (type) => type.productFamily === "iPhone" || type.name.startsWith("iPhone"),
    );
    if (deviceType !== undefined) {
      return {
        action: "create",
        name: RUNTIME_SIMULATOR_NAME,
        deviceType: deviceType.identifier,
        deviceTypeName: deviceType.name,
        runtime: runtime.identifier,
        runtimeName: runtime.name,
      };
    }
  }
  throw new Error("no available iOS runtime with an iPhone device type");
}
