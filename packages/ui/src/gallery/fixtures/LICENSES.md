# Gallery fixture media licences

The binary files in this directory are generated in this repository by `bun run gen:media` with
the system ffmpeg (`ffmpeg version 9.1-https://www.martin-riedl.de Copyright (c) 2000-2026 the FFmpeg developers`, the version used for the committed files). They are
licensed under the repository licence `MIT OR Apache-2.0`. They are development fixtures for the
gallery and are not part of a published package.

| File                | Contents                                                                            | Production                                                                 |
| ------------------- | ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `test-tone.m4a`     | 440 Hz mono sine tone, AAC 44.1 kHz, 2.0 s                                          | `ffmpeg` lavfi `sine` input encoded by `bun run gen:media`                 |
| `test-tone.webm`    | 440 Hz mono sine tone, Opus 48 kHz, 2.008 s container duration                      | `ffmpeg` lavfi `sine` input encoded by `bun run gen:media`                 |
| `test-pattern.mp4`  | 320×180 `testsrc2` pattern, H.264 yuv420p 15 fps with mono AAC 44.1 kHz tone, 1.2 s | `ffmpeg` lavfi `testsrc2` and `sine` inputs encoded by `bun run gen:media` |
| `test-pattern.webm` | 320×180 `testsrc2` pattern, VP8 10 fps, no audio, 1.2 s                             | `ffmpeg` lavfi `testsrc2` input encoded by `bun run gen:media`             |
