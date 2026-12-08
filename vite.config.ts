import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

import { glueViteBase } from "./src/lib/app-base";

function paintBeforeStylesheet(): Plugin {
  return {
    name: "glue-paint-before-stylesheet",
    apply: "build",
    transformIndexHtml(html) {
      return html.replace(/<link rel="stylesheet"(?![^>]*\sonload=)/g, '<link rel="stylesheet" media="print" onload="this.media=\'all\'"');
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  base: glueViteBase(mode),
  server: {
    host: "::",
    port: 8081,
    strictPort: true,
    origin: "http://localhost:3000",
  },
  plugins: [react(), paintBeforeStylesheet(), mode === "development" && componentTagger()].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
