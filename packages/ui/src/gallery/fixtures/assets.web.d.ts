// Vite asset imports resolve to served URLs.
declare module "*.webm" {
  const url: string;
  export default url;
}
declare module "*.gif" {
  const url: string;
  export default url;
}
declare module "*.gif?no-inline" {
  const url: string;
  export default url;
}
declare module "*.png" {
  const url: string;
  export default url;
}
