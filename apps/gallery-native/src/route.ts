export type GalleryTheme = "light" | "dark";

export type GalleryRoute = {
  readonly group: string;
  readonly component: string;
  readonly state: string;
  readonly theme: GalleryTheme;
};

export type GalleryLink =
  | { readonly kind: "specimen"; readonly route: GalleryRoute }
  | { readonly kind: "unknown" };

const unknownLink = { kind: "unknown" } as const;

export function parseGalleryLink(url: string): GalleryLink {
  const match =
    /^qntxgallery:\/\/specimen\/([a-z]+)\/([A-Z][A-Za-z0-9]*)\/([A-Z][A-Za-z0-9]*)(?:\?theme=(light|dark))?$/.exec(
      url,
    );
  const [, group, component, state, theme] = match ?? [];
  if (group === undefined || component === undefined || state === undefined) {
    return unknownLink;
  }
  return {
    kind: "specimen",
    route: { group, component, state, theme: theme === "dark" ? "dark" : "light" },
  };
}

export function subscribeGallery(
  initial: () => Promise<string | undefined>,
  listen: (onUrl: (url: string) => void) => () => void,
  render: (link: GalleryLink) => void,
): () => void {
  let pending = true;
  const remove = listen((url) => {
    pending = false;
    render(parseGalleryLink(url));
  });
  void (async () => {
    let url: string | undefined;
    try {
      url = await initial();
    } catch {
      if (pending) {
        render(unknownLink);
      }
      return;
    }
    if (pending) {
      render(url === undefined ? unknownLink : parseGalleryLink(url));
    }
  })();
  return () => {
    pending = false;
    remove();
  };
}
