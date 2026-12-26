import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";

import { Button, ThemeSync, UiProvider } from "@qntx/ui";

import { task } from "../../../evidence/comparisons/button-baseline.json";

import "../../../apps/gallery/src/index.css";

function getDialog() {
  const dialog = document.querySelector("dialog");
  if (!dialog) {
    throw new Error("Missing dialog");
  }
  return dialog;
}
const dialog = getDialog();
const theme = location.search === "?dark" ? "dark" : "light";

/** @param {KeyboardEvent} event */
function containTab(event) {
  if (event.key !== "Tab") {
    return;
  }
  const input = document.querySelector("dialog input");
  const last = [...document.querySelectorAll("dialog button:enabled")].at(-1);
  if (!(input instanceof HTMLElement) || !(last instanceof HTMLElement)) {
    throw new TypeError("Missing controls");
  }
  if (!event.shiftKey && (event.target === last || event.target === document.body)) {
    event.preventDefault();
    input.focus();
  } else if (event.shiftKey && (event.target === input || event.target === document.body)) {
    event.preventDefault();
    last.focus();
  }
}

export function Settings() {
  const [attempts, setAttempts] = useState(0);
  const [cancels, setCancels] = useState(0);
  const [state, setState] = useState("idle");
  useEffect(() => {
    dialog.showModal();
    document.addEventListener("keydown", containTab);
    return () => {
      dialog.close();
      document.removeEventListener("keydown", containTab);
    };
  }, []);
  useEffect(() => {
    if (state !== "pending") {
      return;
    }
    const timer = setTimeout(
      () => setState(attempts === 1 ? "rejected" : "saved"),
      task.service.latencyMs,
    );
    return () => clearTimeout(timer);
  }, [attempts, state]);

  function save() {
    setAttempts((n) => n + 1);
    setState("pending");
  }

  return (
    <div
      className="flex flex-col gap-4"
      data-testid="form"
      data-state={state}
      data-attempts={attempts}
      data-cancels={cancels}
    >
      <h1 id="title" className="text-lg font-bold">
        Benachrichtigungen
      </h1>
      <label className="flex flex-col gap-1 text-sm">
        Bezeichnung
        <input
          className="border-line-strong bg-surface rounded-lg border px-2 py-1.5"
          defaultValue="Tägliche Zusammenfassung"
        />
      </label>
      {state === "rejected" && (
        <p className="text-danger">Validierung fehlgeschlagen. Bitte erneut versuchen.</p>
      )}
      {state === "saved" && <p>Gespeichert</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <Button
          label={task.cancelLabel}
          variant="outline"
          onPress={() => setCancels((n) => n + 1)}
        />
        <Button label={task.saveLabel} loading={state === "pending"} onPress={save} />
      </div>
    </div>
  );
}

createRoot(dialog).render(
  <UiProvider>
    <ThemeSync theme={theme} brand="meowl" accent="green" textSize="default" />
    <Settings />
  </UiProvider>,
);
