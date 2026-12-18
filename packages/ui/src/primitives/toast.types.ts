export type ToastTone = "default" | "danger";

export type ToastAction = {
  label: string;
  onPress: () => void;
};

export type ToastEntry = {
  id: string;
  message: string;
  action?: ToastAction | undefined;
  tone?: ToastTone | undefined;
};

export type ToastShowOptions = {
  message: string;
  action?: ToastAction | undefined;
  tone?: ToastTone | undefined;
};

export type ToastModule = {
  /** Shows a toast; returns its id for `dismiss`. */
  show: (options: ToastShowOptions) => string;
  dismiss: (id: string) => void;
};
