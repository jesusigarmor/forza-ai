/**
 * Layer rules (see the design doc, "Code structure"):
 *   app → components / server        components → lib (client-safe helpers)
 *   server/services → server/db, server/connectors, server/lib
 * Arrows only point down; these rules fail CI when an import goes the wrong way.
 */
/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: "no-circular",
      severity: "error",
      from: {},
      to: { circular: true },
    },
    {
      name: "server-never-imports-ui",
      comment: "Server code must not depend on routes or React components.",
      severity: "error",
      from: { path: "^src/server" },
      to: { path: "^src/(app|components)" },
    },
    {
      name: "components-never-import-server",
      comment: "Components can be client code: data must come in through props, never from src/server.",
      severity: "error",
      from: { path: "^src/components" },
      to: { path: "^src/server" },
    },
    {
      name: "lib-is-client-safe",
      comment: "src/lib is shared with the browser, so it can't reach into the server.",
      severity: "error",
      from: { path: "^src/lib" },
      to: { path: "^src/(server|app|components)" },
    },
    {
      name: "db-is-the-bottom-layer",
      comment: "The database layer depends on nothing else in src/server.",
      severity: "error",
      from: { path: "^src/server/db" },
      to: { path: "^src/server/(services|auth|connectors|tools|agents|jobs)" },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    tsConfig: { fileName: "tsconfig.json" },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: { exportsFields: ["exports"], conditionNames: ["import", "require", "node", "default"] },
  },
};
