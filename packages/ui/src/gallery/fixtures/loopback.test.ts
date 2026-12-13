import { describe, expect, it } from "vite-plus/test";

import { mediaHost } from "./loopback";

describe("mediaHost", () => {
  it("swaps a bare localhost host and keeps scheme, port and path", () => {
    expect(mediaHost("http://localhost:4191/assets/photo.png", "media.localhost")).toBe(
      "http://media.localhost:4191/assets/photo.png",
    );
    expect(mediaHost("http://localhost:8081/assets/photo.png", "127.0.0.1")).toBe(
      "http://127.0.0.1:8081/assets/photo.png",
    );
  });

  it("leaves any other hostname untouched", () => {
    expect(mediaHost("http://127.0.0.1:4191/assets/photo.png", "media.localhost")).toBe(
      "http://127.0.0.1:4191/assets/photo.png",
    );
    expect(mediaHost("https://cdn.example.com/a.png", "media.localhost")).toBe(
      "https://cdn.example.com/a.png",
    );
  });

  it("returns a non-absolute URI unchanged", () => {
    expect(mediaHost("dev-photo-landscape.png", "media.localhost")).toBe("dev-photo-landscape.png");
  });
});
