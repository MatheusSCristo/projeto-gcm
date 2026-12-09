import { configDefaults, defineConfig } from "vitest/config";

// Testes unitários (npm test). Os testes de API ficam de fora porque precisam da API no ar.
export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    exclude: [...configDefaults.exclude, "tests/api/**"],
  },
});
