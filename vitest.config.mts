import { fileURLToPath } from "node:url";
import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

// Two projects:
// - unit: pure functions, no services (`npm test`).
// - db:   server actions and SQL against the local Supabase stack
//         (`npm run test:db`; needs `supabase start`). Files run one at a time
//         because they share the single event_state row.
const env = loadEnv("test", process.cwd(), "");

export default defineConfig({
  resolve: {
    alias: {
      // Same "@/…" import alias as tsconfig.json.
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // `server-only` throws outside Next's server bundles; tests are server code.
      "server-only": fileURLToPath(new URL("./src/test/server-only-stub.ts", import.meta.url)),
    },
  },
  test: {
    projects: [
      {
        extends: true,
        test: { name: "unit", include: ["src/**/*.test.ts"], exclude: ["src/**/*.db.test.ts"] },
      },
      {
        extends: true,
        test: {
          name: "db",
          include: ["src/**/*.db.test.ts"],
          fileParallelism: false,
          testTimeout: 30_000,
          hookTimeout: 30_000,
          // Tests run on the Mac, not in the app container, so the server code
          // reaches Supabase at the public localhost URL.
          env: { ...env, SUPABASE_URL_SERVER: env.NEXT_PUBLIC_SUPABASE_URL },
        },
      },
    ],
  },
});
