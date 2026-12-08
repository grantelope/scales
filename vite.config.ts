import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// GitHub Pages serves this repo at https://grantelope.github.io/scales/
export default defineConfig({
  base: "/scales/",
  plugins: [react()],
});
