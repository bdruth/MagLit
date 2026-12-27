import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const worktree = path.resolve(import.meta.dirname, "../..");
assert.match(process.version, /^v24\./);
const entry = path.join(worktree, ".next/standalone/server.js");
const destination = "https://example.com/fixture";
const canonicalBase = "https://short.example.test/";
const active = [];

async function start(port, firestorePort) {
  const server = spawn(process.execPath, [entry], {
    cwd: path.dirname(entry),
    env: {
      PATH: process.env.PATH,
      NODE_ENV: "production",
      PORT: String(port),
      HOSTNAME: "127.0.0.1",
      MAGLIT_BASE_URL: canonicalBase.slice(0, -1),
      MAGLIT_FIRESTORE_EMULATOR_PORT: String(firestorePort),
      PROJECT_ID: "demo-maglit-restore",
      API_KEY: "synthetic-key",
      SECRET_KEY: "synthetic-application-key",
      AUTH_KEY: "synthetic-management-key",
    },
    stdio: "inherit",
  });
  active.push(server);
  const base = "http://127.0.0.1:" + port;
  for (let attempt = 0; attempt < 40; attempt += 1) {
    if (server.exitCode !== null) throw new Error("Fixture app exited");
    const health = await fetch(base + "/", { signal: AbortSignal.timeout(1000) }).catch(() => null);
    if (health?.ok) {
      const body = await health.text();
      assert.ok(body.includes(canonicalBase), "Canonical base reaches rendered HTML at runtime");
      return base;
    }
    await delay(250);
  }
  throw new Error("Fixture app did not start");
}

function request(base, route, body, role = "public") {
  return fetch(base + route, {
    method: body ? "POST" : "GET",
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      Host: role === "management" ? "maglit.example.test" : "short.example.test",
    },
    body: body ? JSON.stringify(body) : undefined,
    redirect: "manual",
    signal: AbortSignal.timeout(12000),
  });
}

try {
  const base = await start(18892, 18891);
  const password = "synthetic-link-password";
  for (const [slug, secret] of [["public-fixture", ""], ["protected-fixture", password]]) {
    assert.equal((await request(base, "/api/create", { slug, link: destination, password: secret }, "management")).status, 200);
  }

  const normal = await request(base, "/public-fixture");
  assert.equal(normal.status, 307);
  assert.equal(normal.headers.get("location"), destination);
  assert.equal((await request(base, "/missing-fixture")).status, 404);

  const locked = await request(base, "/protected-fixture");
  assert.equal(locked.status, 200);
  assert.equal(locked.headers.get("location"), null);
  assert.ok((await locked.text()).includes('"slug":"protected-fixture"'));
  assert.equal((await request(base, "/api/verify", { slug: "protected-fixture", password: "synthetic-wrong-password" })).status, 401);
  const unlocked = await request(base, "/api/verify", { slug: "protected-fixture", password });
  assert.equal(unlocked.status, 200);
  assert.equal((await unlocked.json()).linkData.link, destination);

  const unavailable = await start(18893, 18894);
  const failed = await request(unavailable, "/public-fixture");
  assert.equal(failed.status, 503);
  assert.equal(failed.headers.get("location"), null);
  assert.equal(failed.headers.get("cache-control"), "no-store");

  console.log("Passed canonical base, public redirect, missing link, password handling and unavailable datastore.");
} finally {
  await Promise.all(active.map(async (server) => {
    if (server.exitCode === null && server.signalCode === null) {
      const exited = once(server, "exit");
      server.kill("SIGTERM");
      await Promise.race([exited, delay(5000)]);
      if (server.exitCode === null && server.signalCode === null) server.kill("SIGKILL");
    }
  }));
}
