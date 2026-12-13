import { Toast } from "@base-ui/react/toast";
import type { ToastRootToastObject as ToastObject } from "@base-ui/react/toast";
import { useEffect, useRef, useState } from "react";
import type { CSSProperties, ReactElement } from "react";

import { useCn } from "../provider/ui-hooks";
import { toastManager } from "./toast";
import type { ToastData } from "./toast";
import type { ToastHostProps } from "./toast-host.types";

function ToastItem({ entry }: { entry: ToastObject<ToastData> }): ReactElement {
  const cn = useCn();
  // Single-line toasts are pills; multi-line toasts keep a modest corner.
  const titleRef = useRef<HTMLParagraphElement>(null);
  const [multiLine, setMultiLine] = useState(false);
  useEffect(() => {
    const el = titleRef.current;
    if (el !== null) {
      setMultiLine(el.scrollHeight > 24);
    }
  }, []);
  return (
    <Toast.Root
      toast={entry}
      className={cn(
        "p-3",
        multiLine ? "rounded-xl" : "rounded-full",
        entry.type === "danger" ? "bg-danger-fill text-on-danger" : "bg-toast text-on-toast",
      )}
    >
      <Toast.Title ref={titleRef} className="text-body">
        {entry.title}
      </Toast.Title>
      {entry.data?.action === undefined ? undefined : (
        <Toast.Action
          className="ms-3 font-bold"
          onClick={() => {
            entry.data?.action?.onPress();
            toastManager.close(entry.id);
          }}
        >
          {entry.data.action.label}
        </Toast.Action>
      )}
    </Toast.Root>
  );
}

function ToastList(): ReactElement {
  const { toasts } = Toast.useToastManager<ToastData>();
  return (
    <>
      {toasts.map((entry) => (
        <ToastItem key={entry.id} entry={entry} />
      ))}
    </>
  );
}

export function ToastHost({ bottomOffset = 0 }: ToastHostProps): ReactElement {
  const style: CSSProperties | undefined =
    bottomOffset === 0 ? undefined : { bottom: `${16 + bottomOffset}px` };
  return (
    <Toast.Provider toastManager={toastManager} timeout={4000}>
      <Toast.Viewport
        className="z-toast fixed inset-x-0 bottom-4 flex flex-col items-center gap-2"
        style={style}
      >
        <ToastList />
      </Toast.Viewport>
    </Toast.Provider>
  );
}
