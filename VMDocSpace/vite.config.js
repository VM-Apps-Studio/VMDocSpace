import {defineConfig} from "vite";
// base "./" lets the same build work on GitHub Pages and inside the Android app.
export default defineConfig({base:"./",build:{outDir:"dist",chunkSizeWarningLimit:5000}});
