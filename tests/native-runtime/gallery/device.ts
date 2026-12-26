import { execFileSync, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { join } from "node:path";

import { iosPreflight, iosProject } from "../run.ts";
import type { NativeGalleryPlatform } from "./cases.ts";

const appId = "org.qntx.gallery";
const app = join(process.cwd(), "apps/gallery-native");
const image = "system-images;android-35;google_apis;x86_64";
const minute = 60_000;

export type Device = {
  id: string;
  launch: (url: string) => void;
  screenshot: () => Buffer;
  logs: (started: number) => string;
};

function command(binary: string, args: string[], timeout = minute): string {
  return execFileSync(binary, args, {
    timeout,
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
  }).trim();
}

function build(cwd: string, binary: string, ...args: string[]): void {
  execFileSync(binary, args, {
    cwd,
    stdio: "inherit",
    timeout: 45 * minute,
    env: { ...process.env, CI: "1", NODE_ENV: "production", RCT_NO_LAUNCH_PACKAGER: "1" },
  });
}

function ios(visit: (device: Device) => void): void {
  for (const check of iosPreflight()) {
    if (!check.ok) {
      throw new Error(`${check.name}: ${check.detail}`);
    }
  }
  if (!command("xcodebuild", ["-version"]).startsWith("Xcode 26.5\n")) {
    throw new Error("select Xcode 26.5");
  }
  const sim = (...args: string[]) => command("xcrun", ["simctl", ...args], 3 * minute);
  const id = sim(
    "create",
    `qntx-gallery-${randomUUID()}`,
    "com.apple.CoreSimulator.SimDeviceType.iPhone-17",
    "com.apple.CoreSimulator.SimRuntime.iOS-26-5",
  );
  if (!/^[\da-f-]{36}$/i.test(id)) {
    throw new Error("invalid simctl device identifier");
  }
  try {
    build(app, "bun", "run", "expo", "prebuild", "--platform", "ios", "--no-install");
    build(join(app, "ios"), "pod", "install");
    const { workspace, scheme } = iosProject(app);
    const derived = join(app, "ios", "build");
    build(
      app,
      "xcodebuild",
      "-quiet",
      "-workspace",
      workspace,
      "-scheme",
      scheme,
      "-configuration",
      "Release",
      "-destination",
      `id=${id}`,
      "-derivedDataPath",
      derived,
      "CODE_SIGNING_ALLOWED=NO",
      "COMPILER_INDEX_STORE_ENABLE=NO",
    );
    sim("bootstatus", id, "-b");
    sim("spawn", id, "defaults", "write", "NSGlobalDomain", "AppleLanguages", "-array", "en-US");
    sim("spawn", id, "defaults", "write", "NSGlobalDomain", "AppleLocale", "en_US");
    sim(
      "spawn",
      id,
      "defaults",
      "write",
      "com.apple.Accessibility",
      "ReduceMotionEnabled",
      "-bool",
      "YES",
    );
    sim("shutdown", id);
    sim("bootstatus", id, "-b");
    sim("spawn", id, "launchctl", "setenv", "TZ", "UTC");
    sim("ui", id, "content_size", "large");
    sim("ui", id, "appearance", "light");
    sim(
      "status_bar",
      id,
      "override",
      "--time",
      "09:41",
      "--dataNetwork",
      "wifi",
      "--wifiBars",
      "3",
      "--cellularBars",
      "4",
      "--batteryState",
      "charged",
      "--batteryLevel",
      "100",
    );
    sim("install", id, join(derived, "Build/Products/Release-iphonesimulator", `${scheme}.app`));
    // iOS asks once before the first external URL can open the app.
    sim("openurl", id, "qntxgallery://specimen/unknown/Unknown/Unknown");
    command("maestro", ["--device", id, "test", join(import.meta.dirname, "first-link.yaml")]);
    visit({
      id,
      launch(url) {
        // The previous specimen may have exited before this cold start.
        const stop = spawnSync("xcrun", ["simctl", "terminate", id, appId], {
          encoding: "utf8",
          timeout: minute,
        });
        if (stop.error) {
          throw stop.error;
        }
        if (
          stop.status !== 0 &&
          !(stop.status === 3 && stop.stderr.includes("found nothing to terminate"))
        ) {
          throw new Error(`simctl terminate failed: ${stop.stderr}`);
        }
        sim("openurl", id, url);
      },
      logs: (started) =>
        sim(
          "spawn",
          id,
          "log",
          "show",
          "--style",
          "compact",
          "--last",
          `${Math.ceil((Date.now() - started) / 1000)}s`,
          "--predicate",
          `process == "${scheme}" AND eventMessage CONTAINS "ReactNative"`,
        ),
      screenshot: () =>
        execFileSync("xcrun", ["simctl", "io", id, "screenshot", "--type=png", "-"], {
          timeout: minute,
          maxBuffer: 16 * 1024 * 1024,
        }),
    });
  } finally {
    sim("delete", id);
  }
}

async function android(visit: (device: Device) => void): Promise<void> {
  const name = `qntx-gallery-${randomUUID()}`;
  const id = "emulator-5554";
  const adb = (...args: string[]) => command("adb", ["-s", id, ...args], 3 * minute);
  if (command("adb", ["devices"]).includes(id)) {
    throw new Error(`${id} is already in use`);
  }
  execFileSync(
    "avdmanager",
    ["create", "avd", "--name", name, "--package", image, "--device", "pixel_6"],
    { input: "no\n", timeout: minute },
  );
  try {
    build(app, "bun", "run", "expo", "prebuild", "--platform", "android", "--no-install");
    const directory = join(app, "android");
    build(
      directory,
      "./gradlew",
      ":app:assembleRelease",
      "-PreactNativeArchitectures=x86_64",
      "--no-daemon",
    );
    const emulator = Bun.spawn(
      [
        "emulator",
        "-avd",
        name,
        "-port",
        "5554",
        "-no-window",
        "-no-audio",
        "-no-snapshot",
        "-no-boot-anim",
        "-accel",
        "on",
        "-gpu",
        "swiftshader_indirect",
        "-timezone",
        "UTC",
        "-prop",
        "persist.sys.locale=en-US",
      ],
      { stdout: "inherit", stderr: "inherit" },
    );
    try {
      adb("wait-for-device");
      if (adb("emu", "avd", "name").split(/\r?\n/)[0] !== name) {
        throw new Error("unexpected emulator owner");
      }
      adb("shell", 'while [ "$(getprop sys.boot_completed)" != 1 ]; do sleep 1; done');
      adb("shell", "input", "keyevent", "82");
      adb("shell", "settings", "put", "system", "font_scale", "1.0");
      for (const scale of [
        "window_animation_scale",
        "transition_animation_scale",
        "animator_duration_scale",
      ]) {
        adb("shell", "settings", "put", "global", scale, "0");
      }
      adb("shell", "settings", "put", "global", "sysui_demo_allowed", "1");
      for (const args of [
        ["enter"],
        ["clock", "--es", "hhmm", "0941"],
        ["battery", "--es", "level", "100", "--es", "plugged", "false"],
        ["network", "--es", "wifi", "show", "--es", "level", "4"],
        ["notifications", "--es", "visible", "false"],
      ]) {
        adb(
          "shell",
          "am",
          "broadcast",
          "-a",
          "com.android.systemui.demo",
          "-e",
          "command",
          ...args,
        );
      }
      adb("install", join(directory, "app/build/outputs/apk/release/app-release.apk"));
      visit({
        id,
        launch(url) {
          adb("logcat", "-c");
          const result = adb(
            "shell",
            "am",
            "start",
            "-W",
            "-S",
            "-a",
            "android.intent.action.VIEW",
            "-d",
            url,
            appId,
          );
          if (!result.includes("Status: ok")) {
            throw new Error(`adb launch failed: ${result}`);
          }
        },
        logs: () => adb("logcat", "-d", "-s", "ReactNativeJS:E", "AndroidRuntime:E"),
        screenshot: () =>
          execFileSync("adb", ["-s", id, "exec-out", "screencap", "-p"], {
            timeout: minute,
            maxBuffer: 16 * 1024 * 1024,
          }),
      });
    } finally {
      emulator.kill("SIGKILL");
      await emulator.exited;
    }
  } finally {
    command("avdmanager", ["delete", "avd", "--name", name]);
  }
}

export async function withDevice(
  platform: NativeGalleryPlatform,
  visit: (device: Device) => void,
): Promise<void> {
  const version = command("maestro", ["--version"]);
  if (version !== "2.14.0") {
    throw new Error(`expected Maestro 2.14.0, got ${version}`);
  }
  if (platform === "ios") {
    ios(visit);
  } else {
    await android(visit);
  }
}
