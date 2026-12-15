import { renderHook } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { describe, expect, it, vi } from "vite-plus/test";

import { LeaveGuardContext, useLeaveGuard } from "./leave-guard";
import type { LeaveGuardRegistrar } from "./leave-guard";

function provider(registrar: LeaveGuardRegistrar) {
  return function Wrapper({ children }: { children: ReactNode }): ReactElement {
    return <LeaveGuardContext value={registrar}>{children}</LeaveGuardContext>;
  };
}

describe("useLeaveGuard", () => {
  it("no-ops without a provider", () => {
    const onAttempt = vi.fn();
    const { result } = renderHook(() => useLeaveGuard(true, onAttempt));
    expect(() => {
      result.current.release();
    }).not.toThrow();
  });

  it("registers while enabled and unregisters on disable and unmount", () => {
    const unregister = vi.fn();
    const registrar = vi.fn<LeaveGuardRegistrar>(() => unregister);
    const onAttempt = vi.fn();
    const { rerender, unmount } = renderHook(({ enabled }) => useLeaveGuard(enabled, onAttempt), {
      wrapper: provider(registrar),
      initialProps: { enabled: false },
    });
    expect(registrar).not.toHaveBeenCalled();

    rerender({ enabled: true });
    expect(registrar).toHaveBeenCalledTimes(1);
    const attempt = { proceed: vi.fn() };
    registrar.mock.calls[0]?.[0](attempt);
    expect(onAttempt).toHaveBeenCalledWith(attempt);

    rerender({ enabled: false });
    expect(unregister).toHaveBeenCalledTimes(1);

    rerender({ enabled: true });
    expect(registrar).toHaveBeenCalledTimes(2);
    unmount();
    expect(unregister).toHaveBeenCalledTimes(2);
  });

  it("release unregisters synchronously and keeps the guard released", () => {
    const unregister = vi.fn();
    const registrar = vi.fn<LeaveGuardRegistrar>(() => unregister);
    const { result, rerender } = renderHook(({ enabled }) => useLeaveGuard(enabled, vi.fn()), {
      wrapper: provider(registrar),
      initialProps: { enabled: true },
    });
    expect(registrar).toHaveBeenCalledTimes(1);
    result.current.release();
    expect(unregister).toHaveBeenCalledTimes(1);
    rerender({ enabled: false });
    rerender({ enabled: true });
    expect(registrar).toHaveBeenCalledTimes(1);
  });

  it("an attempt reaches the latest onAttempt after a re-render", () => {
    const unregister = vi.fn();
    const registrar = vi.fn<LeaveGuardRegistrar>(() => unregister);
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = renderHook(({ onAttempt }) => useLeaveGuard(true, onAttempt), {
      wrapper: provider(registrar),
      initialProps: { onAttempt: first },
    });
    rerender({ onAttempt: second });
    const attempt = { proceed: vi.fn() };
    registrar.mock.calls[0]?.[0](attempt);
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledWith(attempt);
  });
});
