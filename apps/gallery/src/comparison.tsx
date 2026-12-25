import { useCallback, useEffect, useState } from "react";
import type { ReactElement } from "react";

import { Button, EmptyState, Text, View } from "@qntx/ui";

// The locked task for the Button baseline comparison: qntx/ui#66 pins the German
// slow-validation dialog — compact width, long save label, 1200 ms validation latency,
// first attempt rejects and the retry accepts.
export const COMPARISON_SAVE_LABEL =
  "Einstellungen für Benachrichtigungen auf diesem Gerät speichern";
export const COMPARISON_CANCEL_LABEL = "Abbrechen";
export const COMPARISON_LATENCY_MS = 1200;
export const COMPARISON_ERROR =
  "Validierung fehlgeschlagen. Bitte erneut versuchen.";

type ComparisonGlobals = {
  __comparisonActivations?: number | undefined;
  __comparisonCancelActivations?: number | undefined;
};

const globals = (): ComparisonGlobals => globalThis as ComparisonGlobals;

function SlowValidationDialog(): ReactElement {
  const [value, setValue] = useState("Tägliche Zusammenfassung");
  const [pending, setPending] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [error, setError] = useState<string | undefined>(undefined);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    globals().__comparisonActivations = 0;
    globals().__comparisonCancelActivations = 0;
  }, []);

  const activate = useCallback((): void => {
    globals().__comparisonActivations =
      (globals().__comparisonActivations ?? 0) + 1;
    setPending(true);
    setError(undefined);
    const attempt = attempts + 1;
    setAttempts(attempt);
    globalThis.setTimeout(() => {
      setPending(false);
      if (attempt === 1) {
        setError(COMPARISON_ERROR);
      } else {
        setSaved(true);
      }
    }, COMPARISON_LATENCY_MS);
  }, [attempts]);

  const cancel = useCallback((): void => {
    globals().__comparisonCancelActivations =
      (globals().__comparisonCancelActivations ?? 0) + 1;
  }, []);

  return (
    <View className="bg-base min-h-screen items-start p-4">
      <View
        className="bg-card border-line w-80 gap-4 rounded-2xl border p-4"
        testID="comparison-dialog"
      >
        <Text className="text-ink text-lg font-bold" testID="comparison-title">
          Benachrichtigungen
        </Text>
        <label
          className="text-ink flex flex-col gap-1 text-sm"
          htmlFor="comparison-input"
        >
          Label
          <input
            id="comparison-input"
            data-testid="comparison-input"
            className="border-line-strong bg-surface text-ink rounded-lg border px-2 py-1.5"
            value={value}
            onChange={(event) => {
              setValue(event.target.value);
            }}
          />
        </label>
        {error === undefined ? undefined : (
          <Text className="text-danger text-sm" testID="comparison-error">
            {error}
          </Text>
        )}
        {saved ? (
          <Text
            className="text-ink-secondary text-sm"
            testID="comparison-saved"
          >
            Gespeichert
          </Text>
        ) : undefined}
        <View
          className="flex-row flex-wrap justify-end gap-2"
          testID="comparison-actions"
        >
          <Button
            label={COMPARISON_CANCEL_LABEL}
            variant="outline"
            size="md"
            onPress={cancel}
            testID="comparison-cancel"
          />
          <Button
            label={COMPARISON_SAVE_LABEL}
            variant="primary"
            size="md"
            loading={pending}
            onPress={activate}
            testID="comparison-save"
          />
        </View>
      </View>
    </View>
  );
}

export function ComparisonScreen({
  component,
  state,
}: {
  component: string;
  state: string;
}): ReactElement {
  if (component === "Button" && state === "slow-validation-dialog") {
    return <SlowValidationDialog />;
  }
  return (
    <EmptyState
      title="Unknown comparison"
      description="No such comparison harness."
    />
  );
}
