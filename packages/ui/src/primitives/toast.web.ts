import { Toast } from "@base-ui/react/toast";

import type { ToastAction, ToastModule, ToastTone } from "./toast.types";

export type ToastData = {
  action?: ToastAction | undefined;
  tone?: ToastTone | undefined;
};

export const toastManager = Toast.createToastManager<ToastData>();

export const toast: ToastModule = {
  show(options) {
    return toastManager.add({
      title: options.message,
      type: options.tone ?? "default",
      timeout: 4000,
      data: { action: options.action },
    });
  },
  dismiss(id) {
    toastManager.close(id);
  },
};
