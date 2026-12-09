import { defineConfig } from "vitest/config";

// Testes de API (npm run test:api). Chamam a API por HTTP no endereço de API_URL
// (padrão http://localhost:3000), que precisa estar no ar, por exemplo no container Docker.
export default defineConfig({
  test: {
    include: ["tests/api/**/*.test.ts"],
    testTimeout: 10_000,
  },
});
