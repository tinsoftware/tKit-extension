// Tệp SVG nhập dạng chuỗi (esbuild loader "text"). / SVG files imported as strings (esbuild "text" loader).
declare module '*.svg' {
  const svg: string;
  export default svg;
}
