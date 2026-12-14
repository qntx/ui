// Vite asset imports resolve to served URLs.
declare module "*.webm" {
  const url: string;
  export default url;
}
