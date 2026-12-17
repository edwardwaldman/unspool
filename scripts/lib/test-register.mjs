// Preload for the test suite (scripts/tests): everything scripts/lib/ts-register.mjs does (extensionless and "@/..."
// imports resolve to the app's .ts files, "server-only" is a no-op), plus request-scoped next/headers and next/server
// stand-ins (scripts/lib/test-hooks.mjs). Use with
//   node --experimental-transform-types --experimental-test-module-mocks --no-warnings --import ./scripts/lib/test-register.mjs --test "scripts/tests/**/*.test.mts"
import { register } from "node:module";
import "./ts-register.mjs";

// Registered last, so it is asked first: its two names short-circuit before ts-hooks' next/server stub.
register("./test-hooks.mjs", import.meta.url);
