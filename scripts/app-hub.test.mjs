import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { randomBytes, generateKeyPairSync } from "node:crypto";
import ts from "typescript";
import { PGlite } from "@electric-sql/pglite";
import * as core from "../lib/app-hub/core.mjs";
import * as windows from "../lib/app-hub/windows.mjs";
import { parseApkMetadata } from "./app-hub/apk-validation.mjs";
const require = createRequire(import.meta.url);
const { NextRequest } = require("next/server");
function load(file, deps = {}) {
  const source = ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  }).outputText;
  const m = { exports: {} };
  new Function("require", "module", "exports", source)(
    (name) => name === './windows.mjs' ? windows : (Object.hasOwn(deps, name) ? deps[name] : require(name)),
    m,
    m.exports,
  );
  return m.exports;
}
process.env.ADMIN_SESSION_SECRET = "app-hub-test-only-secret-".repeat(3);
process.env.HUB_BLOB_READ_WRITE_TOKEN = "test-only-storage";
process.env.HUB_MANIFEST_KEY_ID = "test-key";
process.env.HUB_PUBLIC_ORIGIN = "https://hub.example";
const pair = generateKeyPairSync("ed25519");
process.env.HUB_MANIFEST_PRIVATE_KEY = pair.privateKey.export({
  type: "pkcs8",
  format: "pem",
});
const session = load("lib/admin/auth.ts");
const badging =
  "package: name='com.example.test' versionCode='2' versionName='2.0'\nsdkVersion:'26'\nnative-code: 'arm64-v8a' 'x86_64'\n";
const cert = `Signer #1 certificate SHA-256 digest: ${"a".repeat(64)}\n`;
test("strict Android metadata and signer parsing", () => {
  assert.equal(parseApkMetadata(badging, cert).versionCode, 2);
  assert.deepEqual(parseApkMetadata(badging, cert).architectures, [
    "arm64-v8a",
    "x86_64",
  ]);
  assert.throws(() => parseApkMetadata(badging, cert + cert));
  assert.throws(() =>
    parseApkMetadata(
      badging,
      "Signer #1 certificate DN: CN=Android Debug\n" + cert,
    ),
  );
  assert.throws(() => parseApkMetadata("not an APK", cert));
});
test("signed manifests reject tampering and the wrong trusted key", () => {
  const envelope = core.signManifest(
    { versionCode: 2 },
    process.env.HUB_MANIFEST_PRIVATE_KEY,
    "test-key",
  );
  assert.equal(
    core.verifyManifest(
      envelope,
      pair.publicKey.export({ type: "spki", format: "pem" }),
    ),
    true,
  );
  assert.equal(
    core.verifyManifest(
      {
        ...envelope,
        payload: Buffer.from('{"versionCode":3}').toString("base64"),
      },
      pair.publicKey.export({ type: "spki", format: "pem" }),
    ),
    false,
  );
  const other = generateKeyPairSync("ed25519");
  assert.equal(
    core.verifyManifest(
      envelope,
      other.publicKey.export({ type: "spki", format: "pem" }),
    ),
    false,
  );
});
test("package validation rejects untrusted identity, checksum, size, version and certificate", () => {
  const report = {
    ...parseApkMetadata(badging, cert),
    sizeBytes: 10,
    sha256: "b".repeat(64),
  };
  const expected = {
    package_name: "com.example.test",
    version_code: 2,
    version_name: "2.0",
    size_bytes: 10,
    signers: ["a".repeat(64)],
  };
  assert.equal(core.assertValidation(report, expected), report);
  for (const patch of [
    { sha256: "bad" },
    { signingCertificateSha256: "c".repeat(64) },
    { packageName: "wrong" },
    { signatureVerified: false },
    { versionCode: 3 },
    { debuggable: true },
    { sizeBytes: 9 },
  ])
    assert.throws(() =>
      core.assertValidation({ ...report, ...patch }, expected),
    );
  for (const value of [null, "", -1, 1.1, "12x"])
    assert.throws(() => core.integer(value, "version", 1));
});
test("actual PostgreSQL schema and HTTP lifecycle (test-only storage and validator report)", async (t) => {
  const db = new PGlite();
  await db.exec(readFileSync("db/migrations/023_app_hub.sql", "utf8"));
  await db.exec(readFileSync("db/migrations/024_app_hub_windows.sql", "utf8"));
  await db.exec(
    'CREATE TABLE app_documents(id text PRIMARY KEY,document jsonb NOT NULL); INSERT INTO app_documents VALUES(\'other-staff\',\'{"_type":"staffMember","status":"active"}\'),(\'developer-staff\',\'{"_type":"staffMember","status":"active"}\')',
  );
  const sql = { query: async (q, p = []) => (await db.query(q, p)).rows };
  const adapter = {
    sql,
    findApp: async (id) =>
      (
        await sql.query(
          "SELECT * FROM hub_applications WHERE id::text=$1 OR slug=$1",
          [id],
        )
      )[0],
    transaction: async (actor, statements) =>
      db.transaction(async (tx) => {
        await tx.query("SELECT set_config('hub.actor',$1,true)", [actor]);
        const rows = [];
        for (const s of statements)
          rows.push((await tx.query(s.query, s.params ?? [])).rows);
        return rows;
      }),
  };
  const permissions = load("lib/admin/permissions.ts", {
    "@/lib/admin/auth": session,
    "@/lib/sanityServer": {
      sanityServer: {
        fetch: async () => ({
          permissions: { appHub: { view: true, edit: true, manage: true } },
        }),
      },
    },
  });
  const auth = load("lib/app-hub/auth.ts", {
    "@/lib/admin/permissions": permissions,
    "./core.mjs": core,
    "./db": adapter,
  });
  const mediaBytes = new Map();
  const blobs = {
    head: async (pathname) => ({
      pathname,
      size: 10,
      url: `https://test.private.blob.vercel-storage.com/${pathname}`,
    }),
    get: async (pathname) => ({
      statusCode: 200,
      stream: new ReadableStream({
        start(c) {
          c.enqueue(mediaBytes.get(pathname) ?? new Uint8Array(10));
          c.close();
        },
      }),
    }),
  };
  const admin = load("lib/app-hub/admin-api.ts", {
    "./core.mjs": core,
    "./db": adapter,
    "./auth": auth,
    "@vercel/blob": blobs,
  });
  const pub = load("lib/app-hub/public-api.ts", {
    "./owner-download": load("lib/app-hub/owner-download.ts", {
      "./core.mjs": core, "./db": adapter,
      "@/lib/mobile/devices": { restoreDevice: async () => null },
    }),
    "./core.mjs": core,
    "./db": adapter,
    "./auth": auth,
    "./admin-api": admin,
    "@vercel/blob": blobs,
  });
  const uploadRoute = load("app/api/app-hub/upload/route.ts", {
    "@/lib/app-hub/auth": auth,
    "@/lib/app-hub/db": adapter,
    "@/lib/app-hub/admin-api": admin,
    "@/lib/app-hub/core.mjs": core,
    "@vercel/blob/client": {
      handleUpload: async (options) => ({
        clientToken: await options.onBeforeGenerateToken(
          options.body.payload.pathname,
        ),
      }),
    },
  });
  const owner = session.createSessionToken("full");
  function request(path, method = "GET", data, token = owner, extra = {}) {
    const headers = {
      "x-vercel-forwarded-for": randomBytes(8).toString("hex"),
      ...extra,
    };
    if (token?.startsWith("cel3_")) headers.authorization = `Bearer ${token}`;
    else if (token) headers.cookie = `${session.COOKIE_NAME}=${token}`;
    if (method !== "GET") {
      headers["content-type"] = "application/json";
      headers.origin ??= "https://hub.example";
    }
    return new NextRequest(`https://hub.example${path}`, {
      method,
      headers,
      body: data === undefined ? undefined : JSON.stringify(data),
    });
  }
  async function call(path, method = "GET", data, token = owner, extra = {}) {
    return admin.handleAdmin(
      request(`/api/app-hub/${path}`, method, data, token, extra),
      { params: Promise.resolve({ path: path.split("/") }) },
    );
  }
  async function publicCall(path, token = null, method = "GET", data) {
    return pub.handlePublic(request(`/api/v1/${path}`, method, data, token), {
      params: Promise.resolve({ path: path.split("?")[0].split("/") }),
    });
  }
  let app, release, worker, org;
  await t.test(
    "private Project Bounce starts as a draft with no invented identity",
    async () => {
      const bounce = await adapter.findApp("project-bounce");
      assert.equal(bounce.status, "draft");
      assert.equal(bounce.visibility, "internal");
      assert.equal(bounce.package_name, null);
      assert.equal((await publicCall("apps/project-bounce")).status, 401);
    },
  );
  await t.test(
    "authentication, partial session, CSRF and organization membership fail closed",
    async () => {
      assert.equal((await call("apps", "GET", undefined, null)).status, 401);
      assert.equal(
        (
          await call(
            "apps",
            "GET",
            undefined,
            session.createSessionToken("partial"),
          )
        ).status,
        401,
      );
      assert.equal(
        (
          await call("apps", "POST", {}, owner, {
            origin: "https://evil.example",
          })
        ).status,
        403,
      );
      assert.equal(
        (
          await call(
            "apps",
            "GET",
            undefined,
            session.createStaffSessionToken("unassigned", "developer"),
          )
        ).status,
        403,
      );
    },
  );
  await t.test(
    "register/edit application and prevent conflicting slugs",
    async () => {
      const response = await call("apps", "POST", {
        slug: "test-app",
        name: "Test-only app",
        platform: "android",
        package_name: "com.example.test",
        visibility: "private",
      });
      assert.equal(response.status, 201);
      app = await response.json();
      org = app.organization_id;
      assert.equal(
        (
          await call(`apps/${app.id}`, "PATCH", {
            description: "Updated test-only description",
          })
        ).status,
        200,
      );
      assert.equal(
        (
          await call("apps", "POST", {
            slug: "test-app",
            name: "Duplicate",
            platform: "web",
          })
        ).status,
        409,
      );
      assert.equal(
        (
          await call("apps", "POST", {
            slug: "bad-app",
            name: "Bad URL",
            platform: "web",
            launch_url: "javascript:alert(1)",
          })
        ).status,
        400,
      );
    },
  );
  await t.test(
    "tenant isolation and explicit developer membership prevent publication",
    async () => {
      await sql.query(
        "INSERT INTO hub_organizations(slug,name) VALUES('other','Other')",
      );
      const other = (
        await sql.query("SELECT id FROM hub_organizations WHERE slug='other'")
      )[0];
      await sql.query(
        "INSERT INTO hub_memberships(organization_id,staff_id,role) VALUES($1,'other-staff','admin'),($2,'developer-staff','developer')",
        [other.id, org],
      );
      assert.equal(
        (
          await call(
            `apps/${app.id}`,
            "GET",
            undefined,
            session.createStaffSessionToken("other-staff", "admin"),
          )
        ).status,
        404,
      );
      const token = `cel3_${randomBytes(32).toString("hex")}`;
      await sql.query(
        "INSERT INTO hub_api_keys(organization_id,name,token_hash,scopes,expires_at) VALUES($1,'other',$2,ARRAY['read'],now()+interval '1 day')",
        [other.id, core.digest(token)],
      );
      assert.equal(
        (await call(`apps/${app.id}`, "GET", undefined, token)).status,
        404,
      );
    },
  );
  await t.test(
    "release creation, duplicate prevention and publication gate",
    async () => {
      const response = await call(`apps/${app.id}/releases`, "POST", {
        version_name: "2.0",
        version_code: 2,
        channel: "internal",
        release_notes: ["Test-only release"],
      });
      assert.equal(response.status, 201);
      release = await response.json();
      assert.equal(
        (
          await call(`apps/${app.id}/releases`, "POST", {
            version_name: "2.0",
            version_code: 2,
          })
        ).status,
        409,
      );
      assert.equal(
        (await call(`releases/${release.id}/publish`, "POST", {})).status,
        409,
      );
      assert.equal(
        (
          await call(`apps/${app.id}`, "PATCH", {
            package_name: "com.changed.identity",
          })
        ).status,
        409,
      );
      await assert.rejects(
        sql.query("UPDATE hub_releases SET status='published' WHERE id=$1", [
          release.id,
        ]),
        /Invalid release transition/,
      );
      assert.equal(
        (
          await call(
            `releases/${release.id}/approve`,
            "POST",
            {},
            session.createStaffSessionToken("developer-staff", "developer"),
          )
        ).status,
        403,
      );
    },
  );
  await t.test(
    "raster uploads validate real content and private media is authorized",
    async () => {
      const bytes = await require("sharp")({
        create: { width: 2, height: 2, channels: 3, background: "#0088cc" },
      })
        .png()
        .toBuffer();
      const reserved = await (
        await call(`apps/${app.id}/media`, "POST", {
          kind: "icon",
          content_type: "image/png",
          size_bytes: bytes.length,
        })
      ).json();
      mediaBytes.set(reserved.media.pathname, bytes);
      assert.equal(
        (
          await call(
            `apps/${app.id}/media/${reserved.media.id}/finalize`,
            "POST",
            {},
          )
        ).status,
        200,
      );
      assert.equal(
        (await publicCall(`apps/${app.id}/media/${reserved.media.id}`)).status,
        401,
      );
      assert.equal(
        (await publicCall(`apps/${app.id}/media/${reserved.media.id}`, owner))
          .status,
        200,
      );
      const bad = await (
        await call(`apps/${app.id}/media`, "POST", {
          kind: "screenshot",
          content_type: "image/png",
          size_bytes: 10,
        })
      ).json();
      assert.equal(
        (
          await call(
            `apps/${app.id}/media/${bad.media.id}/finalize`,
            "POST",
            {},
          )
        ).status,
        400,
      );
      assert.equal(
        (await publicCall(`apps/${app.id}/media/${bad.media.id}`, owner))
          .status,
        404,
      );
    },
  );
  let reservation;
  await t.test(
    "upload reservation, scoped token authorization and exact object finalization",
    async () => {
      reservation = await (
        await call(`releases/${release.id}/upload`, "POST", {
          filename: "test.apk",
          size_bytes: 10,
        })
      ).json();
      assert.ok(reservation.artifact.pathname.endsWith(".apk"));
      const payload = {
        type: "blob.generate-client-token",
        payload: { pathname: reservation.artifact.pathname },
      };
      assert.equal(
        (
          await uploadRoute.POST(
            request("/api/app-hub/upload", "POST", payload, null),
          )
        ).status,
        401,
      );
      const allowed = await uploadRoute.POST(
        request("/api/app-hub/upload", "POST", payload),
      );
      assert.equal(allowed.status, 200);
      const opts = (await allowed.json()).clientToken;
      assert.equal(opts.allowOverwrite, false);
      assert.equal(opts.maximumSizeInBytes, 10);
      assert.equal(
        (await call(`releases/${release.id}/finalize`, "POST", {})).status,
        200,
      );
      assert.equal(
        (
          await uploadRoute.POST(
            request("/api/app-hub/upload", "POST", payload),
          )
        ).status,
        409,
      );
    },
  );
  let claim;
  await t.test(
    "durable worker claim, expiring authorization and independent report checks",
    async () => {
      worker = (
        await (
          await call("keys", "POST", {
            name: "test worker",
            scopes: ["worker"],
            channels: ["internal"],
          })
        ).json()
      ).token;
      assert.equal((await call("worker/claim", "POST", {})).status, 401);
      claim = (await (await call("worker/claim", "POST", {}, worker)).json())
        .job;
      assert.equal(claim.release.id, release.id);
      assert.equal(
        (
          await call(`worker/${claim.id}/download`, "GET", undefined, worker, {
            "x-hub-claim": "wrong",
          })
        ).status,
        409,
      );
      assert.equal(
        (
          await call(`worker/${claim.id}/download`, "GET", undefined, worker, {
            "x-hub-claim": claim.claimToken,
          })
        ).status,
        200,
      );
      await call(`apps/${app.id}/signers`, "POST", { sha256: "a".repeat(64) });
      const report = {
        ...parseApkMetadata(badging, cert),
        sizeBytes: 10,
        sha256: "b".repeat(64),
      };
      const response = await call(
        `worker/${claim.id}/result`,
        "POST",
        report,
        worker,
        { "x-hub-claim": claim.claimToken },
      );
      assert.equal(response.status, 200);
      assert.equal((await response.json()).passed, true);
      assert.equal(
        (
          await call(`worker/${claim.id}/result`, "POST", report, worker, {
            "x-hub-claim": claim.claimToken,
          })
        ).status,
        409,
      );
    },
  );
  await t.test(
    "approval, publication, artifact immutability and channel promotion",
    async () => {
      assert.equal(
        (await call(`releases/${release.id}/approve`, "POST", {})).status,
        200,
      );
      assert.equal(
        (await call(`releases/${release.id}/publish`, "POST", {})).status,
        200,
      );
      assert.equal(
        (await call(`releases/${release.id}/publish`, "POST", {})).status,
        409,
      );
      await assert.rejects(
        sql.query("UPDATE hub_artifacts SET sha256=$2 WHERE release_id=$1", [
          release.id,
          "c".repeat(64),
        ]),
        /immutable/,
      );
      await assert.rejects(
        sql.query(
          "UPDATE hub_releases SET version_name='substituted' WHERE id=$1",
          [release.id],
        ),
        /immutable/,
      );
      assert.equal(
        (
          await call(`releases/${release.id}/promote`, "POST", {
            channel: "stable",
          })
        ).status,
        200,
      );
      assert.equal(
        Number(
          (
            await sql.query(
              "SELECT count(*) AS n FROM hub_artifacts WHERE release_id=$1",
              [release.id],
            )
          )[0].n,
        ),
        1,
      );
    },
  );
  let reader;
  const updatePath = () =>
    `apps/${app.slug}/updates?platform=android&versionCode=1&channel=stable&sdkVersion=35&architecture=arm64-v8a`;
  await t.test(
    "private download authorization, expiration, revocation and channel isolation",
    async () => {
      assert.equal(
        (await publicCall(`releases/${release.id}/download?channel=stable`))
          .status,
        401,
      );
      const key = await (
        await call("keys", "POST", {
          name: "reader",
          scopes: ["read"],
          channels: ["stable"],
          application_id: app.id,
        })
      ).json();
      reader = key.token;
      assert.equal(
        (
          await publicCall(
            `releases/${release.id}/download?channel=stable`,
            reader,
          )
        ).status,
        200,
      );
      assert.equal(
        (
          await publicCall(
            `apps/${app.slug}/updates?platform=android&versionCode=1&channel=internal&sdkVersion=35&architecture=arm64-v8a`,
            reader,
          )
        ).status,
        403,
      );
      await sql.query(
        "UPDATE hub_api_keys SET expires_at=now()-interval '1 second' WHERE id=$1",
        [key.id],
      );
      assert.equal((await publicCall(updatePath(), reader)).status, 403);
      await sql.query(
        "UPDATE hub_api_keys SET expires_at=now()+interval '1 day' WHERE id=$1",
        [key.id],
      );
      await call(`keys/${key.id}`, "DELETE");
      assert.equal((await publicCall(updatePath(), reader)).status, 403);
    },
  );
  await t.test(
    "public update discovery, signed contract and Android compatibility filtering",
    async () => {
      await call(`apps/${app.id}`, "PATCH", {
        visibility: "public",
        status: "available",
      });
      const response = await publicCall(updatePath());
      assert.equal(response.status, 200);
      const result = await response.json();
      assert.equal(result.updateAvailable, true);
      assert.equal(result.release.versionCode, 2);
      assert.equal(
        core.verifyManifest(
          result.signedManifest,
          pair.publicKey.export({ type: "spki", format: "pem" }),
        ),
        true,
      );
      assert.equal(
        JSON.parse(Buffer.from(result.signedManifest.payload, "base64")).release
          .channel,
        "stable",
      );
      for (const query of [
        "versionCode=2&sdkVersion=35&architecture=arm64-v8a",
        "versionCode=1&sdkVersion=25&architecture=arm64-v8a",
        "versionCode=1&sdkVersion=35&architecture=x86",
      ]) {
        const result = await (
          await publicCall(
            `apps/${app.slug}/updates?platform=android&channel=stable&${query}`,
          )
        ).json();
        assert.equal(result.updateAvailable, false);
      }
    },
  );
  await t.test(
    "optional install reports require consent and never imply measured installations",
    async () => {
      assert.equal(
        (
          await publicCall(`apps/${app.slug}/events/install`, null, "POST", {
            releaseId: release.id,
          })
        ).status,
        400,
      );
      assert.equal(
        (
          await publicCall(`apps/${app.slug}/events/install`, null, "POST", {
            releaseId: release.id,
            consent: true,
          })
        ).status,
        202,
      );
    },
  );
  await t.test(
    "withdrawal removes downloads and update offers while preserving audit history",
    async () => {
      assert.equal(
        (
          await call(`releases/${release.id}/withdraw`, "POST", {
            reason: "Test-only withdrawal",
          })
        ).status,
        200,
      );
      assert.equal(
        (await publicCall(`releases/${release.id}/download`)).status,
        404,
      );
      assert.equal(
        (await (await publicCall(updatePath())).json()).updateAvailable,
        false,
      );
      const audit = await sql.query(
        "SELECT * FROM hub_audit WHERE entity_id=$1 AND detail->>'status'='withdrawn'",
        [release.id],
      );
      assert.equal(audit.length, 1);
      assert.equal(audit[0].actor, "owner");
      assert.equal(
        (
          await sql.query("SELECT * FROM hub_artifacts WHERE release_id=$1", [
            release.id,
          ])
        ).length,
        1,
      );
    },
  );
  async function queued(version) {
    const r = await (
      await call(`apps/${app.id}/releases`, "POST", {
        version_name: `${version}.0`,
        version_code: version,
        channel: "internal",
      })
    ).json();
    assert.equal(
      (
        await call(`releases/${r.id}/upload`, "POST", {
          filename: "test.apk",
          size_bytes: 10,
        })
      ).status,
      201,
    );
    assert.equal(
      (await call(`releases/${r.id}/finalize`, "POST", {})).status,
      200,
    );
    const claim = (
      await (await call("worker/claim", "POST", {}, worker)).json()
    ).job;
    assert.equal(claim.release.id, r.id);
    return { r, claim };
  }
  await t.test(
    "invalid worker metadata fails validation and cannot be approved",
    async () => {
      const { r, claim } = await queued(3);
      const result = await (
        await call(
          `worker/${claim.id}/result`,
          "POST",
          {
            ...parseApkMetadata(badging, cert),
            versionCode: 3,
            versionName: "3.0",
            sizeBytes: 10,
            sha256: "b".repeat(64),
            signingCertificateSha256: "c".repeat(64),
          },
          worker,
          { "x-hub-claim": claim.claimToken },
        )
      ).json();
      assert.equal(result.passed, false);
      assert.equal(
        (await call(`releases/${r.id}/approve`, "POST", {})).status,
        409,
      );
    },
  );
  await t.test(
    "expired worker claims cannot finalize; scheduled publication is due-time gated",
    async () => {
      const { r, claim } = await queued(4);
      const report = {
        ...parseApkMetadata(badging, cert),
        versionCode: 4,
        versionName: "4.0",
        sizeBytes: 10,
        sha256: "b".repeat(64),
      };
      await sql.query(
        "UPDATE hub_validation_jobs SET lease_until=now()-interval '1 second' WHERE id=$1",
        [claim.id],
      );
      assert.equal(
        (
          await call(`worker/${claim.id}/result`, "POST", report, worker, {
            "x-hub-claim": claim.claimToken,
          })
        ).status,
        409,
      );
      await sql.query(
        "UPDATE hub_validation_jobs SET lease_until=now()+interval '5 minutes' WHERE id=$1",
        [claim.id],
      );
      assert.equal(
        (
          await call(`worker/${claim.id}/result`, "POST", report, worker, {
            "x-hub-claim": claim.claimToken,
          })
        ).status,
        200,
      );
      await call(`releases/${r.id}/approve`, "POST", {});
      assert.equal(
        (
          await call(`releases/${r.id}/schedule`, "POST", {
            scheduled_at: new Date(Date.now() + 60000).toISOString(),
          })
        ).status,
        200,
      );
      assert.equal(
        (await call(`releases/${r.id}/publish`, "POST", {})).status,
        409,
      );
      assert.deepEqual(
        (await (await call("publish-due", "POST", {})).json()).published,
        [],
      );
      await sql.query(
        "UPDATE hub_releases SET scheduled_at=now()-interval '1 second' WHERE id=$1",
        [r.id],
      );
      assert.deepEqual(
        (await (await call("publish-due", "POST", {})).json()).published,
        [r.id],
      );
    },
  );
  await t.test(
    "rate limits return 429 and oversized streamed JSON returns 413",
    async () => {
      const req = request("/api/v1/apps/test-app", "GET", undefined, null, {
        "x-vercel-forwarded-for": "rate-limit-test",
      });
      for (let n = 0; n < 120; n++) await auth.rateLimit(req);
      await assert.rejects(auth.rateLimit(req), (e) => e.status === 429);
      assert.equal(
        (await call("apps", "POST", { description: "x".repeat(70000) })).status,
        413,
      );
    },
  );
  await t.test('Windows MSI lifecycle uses an independent platform claim and signed schema 2', async () => {
    const created = await call('apps','POST',{slug:'windows-test',name:'Windows test',platform:'windows',package_name:'com.cel3.portal.windows',visibility:'internal',status:'draft'});
    assert.equal(created.status,201); const win = await created.json();
    const reserved = await call(`apps/${win.id}/releases`,'POST',{version_name:'2.0.0',version_code:2,channel:'internal',release_notes:['Windows fixture']});
    assert.equal(reserved.status,201); const release = await reserved.json();
    assert.equal(release.platform,'windows');
    assert.equal((await call(`releases/${release.id}/upload`,'POST',{filename:'wrong.apk',size_bytes:10})).status,400);
    const upload = await call(`releases/${release.id}/upload`,'POST',{filename:'portal.msi',size_bytes:10});
    assert.equal(upload.status,201);
    assert.equal((await call(`releases/${release.id}/finalize`,'POST',{})).status,200);
    assert.equal((await (await call('worker/claim','POST',{},worker)).json()).job,null);
    const claim = (await (await call('worker/claim','POST',{platforms:['windows']},worker)).json()).job;
    assert.equal(claim.application.platform,'windows');
    const report = {platform:'windows',installerFormat:'msi',publisherProtection:'hub_manifest',payloadVerified:true,buildConfiguration:'Release',packageName:win.package_name,versionName:'2.0.0',versionCode:2,sizeBytes:10,sha256:'d'.repeat(64),architectures:['x64'],minimumWindowsBuild:19041,authenticodeStatus:'unsigned',signatureVerified:false,signingCertificateSha256:null,upgradeCode:'{72816373-DC23-4B6C-AB72-612033C6B637}'};
    const expected={package_name:win.package_name,version_name:'2.0.0',version_code:2,size_bytes:10,signers:[]};
    for(const patch of [{platform:'android'},{payloadVerified:false},{architectures:['arm64']},{authenticodeStatus:'invalid'},{signatureVerified:true},{packageName:'other'},{versionCode:3}]) assert.throws(()=>windows.assertWindowsValidation({...report,...patch},expected));
    assert.throws(()=>windows.assertWindowsValidation(report,{...expected,signers:['a'.repeat(64)]}));
    const result=await call(`worker/${claim.id}/result`,'POST',report,worker,{'x-hub-claim':claim.claimToken});
    assert.equal(result.status,200); assert.equal((await result.json()).passed,true);
    assert.equal((await call(`releases/${release.id}/approve`,'POST',{})).status,200);
    assert.equal((await call(`releases/${release.id}/publish`,'POST',{})).status,200);
    assert.equal((await call(`releases/${release.id}/promote`,'POST',{channel:'stable'})).status,200);
    await call(`apps/${win.id}`,'PATCH',{visibility:'public',status:'beta'});
    const path=`apps/${win.slug}/updates?platform=windows&versionCode=1&channel=stable&osBuild=26200&architecture=x64`;
    const response=await publicCall(path); assert.equal(response.status,200);
    const data=await response.json(); assert.equal(data.schemaVersion,2); assert.equal(data.updateAvailable,true);
    assert.equal(core.verifyManifest(data.signedManifest,pair.publicKey.export({type:'spki',format:'pem'})),true);
    const payload=JSON.parse(Buffer.from(data.signedManifest.payload,'base64'));
    assert.equal(payload.release.artifact.authenticodeStatus,'unsigned'); assert.equal(payload.release.packageName,win.package_name);
    assert.equal((await (await publicCall(path.replace('osBuild=26200','osBuild=18362'))).json()).updateAvailable,false);
    assert.equal((await (await publicCall(path.replace('versionCode=1','versionCode=2'))).json()).updateAvailable,false);
    assert.equal((await publicCall(path.replace('architecture=x64','architecture=arm64'))).status,400);
    assert.equal((await publicCall(`releases/${release.id}/download`)).headers.get('content-type'),'application/x-msi');
  });
  await db.close();
});
