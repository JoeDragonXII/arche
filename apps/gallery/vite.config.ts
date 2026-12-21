import { defineConfig } from "vite";

export default defineConfig({
  server: { fs: { strict: true } },
  build: {
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) return;
          if (id.includes("react-dom") || id.includes("/react/") || id.includes("\\react\\") || id.includes("scheduler"))
            return "vendor-react";
          if (id.includes("lucide-react")) return "vendor-icons";
          if (id.includes("react-moveable") || id.includes("@daybrush"))
            return "vendor-moveable";
          if (id.includes("zod")) return "vendor-zod";
        },
      },
    },
  },
});
