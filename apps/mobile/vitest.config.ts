import { defineConfig } from "vitest/config";

// Only the plain logic in `src/lib` is tested here; screens are checked in the simulator.
export default defineConfig({ test: { include: ["test/**/*.test.ts"] } });
