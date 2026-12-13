/// <reference types="uniwind/types" />

// Metro asset modules resolve to numeric asset descriptors consumed by expo-asset.
declare module "*.png" {
  const source: number;
  export default source;
}

declare module "*.mp4" {
  const source: number;
  export default source;
}

declare module "*.gif" {
  const source: number;
  export default source;
}

declare module "*.m4a" {
  const source: number;
  export default source;
}
