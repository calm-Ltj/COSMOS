import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      input: ["index.html", "atlas.html"],
      output: {
        manualChunks(id) {
          if (id.includes("/three/build/three.core")) return "three-core";
          if (id.includes("/three/build/three.module")) return "three-renderer";
          if (id.includes("/react-dom/")) return "react-dom";
        },
      },
    },
  },
});
