import { writeFileSync, mkdirSync } from "node:fs";
const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const str = { type: "string" };
const paths = {};
function operation(path, method, summary, options = {}) {
  const parameters = [...path.matchAll(/\{([^}]+)\}/g)].map((m) => ({
    name: m[1],
    in: "path",
    required: true,
    schema: str,
  }));
  const responses = {
    200: {
      description: "Successful response",
      content: {
        "application/json": { schema: options.response ?? { type: "object" } },
      },
    },
    400: {
      description: "Invalid request",
      content: { "application/json": { schema: ref("Error") } },
    },
    401: { description: "Authentication required" },
    403: { description: "Permission, organization or channel denied" },
    404: { description: "Unavailable resource" },
    409: {
      description:
        "Duplicate version, invalid lifecycle transition, closed upload or stale worker claim",
    },
    429: { description: "Rate limited" },
    503: {
      description:
        "Missing infrastructure configuration or service unavailable",
    },
  };
  paths[path] ??= {};
  paths[path][method] = {
    summary,
    security: options.public
      ? [{}, { bearer: [] }]
      : [{ bearer: [] }, { adminCookie: [] }],
    parameters: [...parameters, ...(options.parameters ?? [])],
    responses,
    ...(options.body
      ? {
          requestBody: {
            required: true,
            content: { "application/json": { schema: options.body } },
          },
        }
      : {}),
  };
  if (options.created) responses["201"] = { description: "Created" };
  if (options.accepted)
    responses["202"] = {
      description: "Accepted client report; not independently verified",
    };
  if (options.binary)
    responses["200"] = {
      description: "Authorized private stream; no storage URL is returned",
      content: {
        [options.binary]: { schema: { type: "string", format: "binary" } },
      },
    };
}
const query = (name, schema = str, required = false) => ({
  name,
  in: "query",
  required,
  schema,
});
const object = (properties) => ({ type: "object", properties });
const channel = {
  type: "string",
  enum: ["internal", "alpha", "beta", "stable", "enterprise"],
};
operation("/api/v1/apps/{appId}", "get", "Authorized application metadata", {
  public: true,
});
operation(
  "/api/v1/apps/{appId}/updates",
  "get",
  "Find a newer compatible validated release and sign its manifest",
  {
    public: true,
    response: ref("UpdateResponse"),
    parameters: [
      query("platform", { type: "string", enum: ["android"] }, true),
      query("versionCode", { type: "integer", minimum: 1 }, true),
      query("versionName"),
      query("channel", channel),
      query("sdkVersion", { type: "integer", minimum: 1 }, true),
      query(
        "architecture",
        {
          type: "string",
          enum: ["arm64-v8a", "armeabi-v7a", "x86", "x86_64", "armeabi"],
        },
        true,
      ),
    ],
  },
);
operation(
  "/api/v1/apps/{appId}/releases",
  "get",
  "Published release history for an authorized channel",
  {
    public: true,
    parameters: [
      query("channel", channel),
      query("offset", { type: "integer", minimum: 0 }),
    ],
  },
);
operation(
  "/api/v1/releases/{releaseId}/download",
  "get",
  "Authorize a fresh package download; withdrawn releases fail closed",
  {
    public: true,
    binary: "application/vnd.android.package-archive",
    parameters: [query("channel", channel)],
  },
);
operation(
  "/api/v1/apps/{appId}/media/{mediaId}",
  "get",
  "Authorized raster listing media",
  { public: true, binary: "image/png" },
);
for (const event of ["install", "update"])
  operation(
    `/api/v1/apps/{appId}/events/${event}`,
    "post",
    `Accept optional ${event} report without personal application data`,
    {
      public: true,
      accepted: true,
      body: {
        ...object({
          releaseId: { type: "string", format: "uuid" },
          consent: { type: "boolean", const: true },
        }),
        required: ["releaseId", "consent"],
      },
    },
  );
operation(
  "/api/app-hub/overview",
  "get",
  "Organization aggregates and recent audit activity",
);
operation(
  "/api/app-hub/apps",
  "get",
  "Organization registry, up to 100 records",
  { parameters: [query("offset", { type: "integer", minimum: 0 })] },
);
operation(
  "/api/app-hub/apps",
  "post",
  "Register an application in the authorized organization",
  { body: ref("ApplicationInput"), created: true },
);
operation(
  "/api/app-hub/apps/{appId}",
  "get",
  "Application detail, releases, validation results and public signer fingerprints",
);
operation(
  "/api/app-hub/apps/{appId}",
  "patch",
  "Edit application metadata (identity locks after first release)",
  { body: ref("ApplicationInput") },
);
operation(
  "/api/app-hub/apps/{appId}/signers",
  "post",
  "Release manager registers a trusted public certificate fingerprint",
  { body: object({ sha256: str }), created: true },
);
operation(
  "/api/app-hub/apps/{appId}/releases",
  "post",
  "Create immutable-version Android release draft",
  { body: ref("ReleaseInput"), created: true },
);
operation(
  "/api/app-hub/apps/{appId}/media",
  "post",
  "Reserve a scoped private image upload",
  {
    created: true,
    body: object({
      kind: { type: "string", enum: ["icon", "screenshot"] },
      content_type: {
        type: "string",
        enum: ["image/png", "image/jpeg", "image/webp"],
      },
      size_bytes: { type: "integer", maximum: 10000000 },
    }),
  },
);
operation(
  "/api/app-hub/apps/{appId}/media/{mediaId}/finalize",
  "post",
  "Verify image format, dimensions and size; attach to listing",
  { body: object({}) },
);
operation(
  "/api/app-hub/releases/{releaseId}/upload",
  "post",
  "Reserve or resume the unique immutable APK pathname",
  {
    created: true,
    body: object({
      filename: str,
      size_bytes: { type: "integer", minimum: 1, maximum: 536870912 },
    }),
  },
);
operation(
  "/api/app-hub/upload",
  "post",
  "Vercel Blob client-token protocol; requires an open authorized reservation",
  {
    body: object({
      type: { type: "string", const: "blob.generate-client-token" },
      payload: object({
        pathname: str,
        callbackUrl: str,
        clientPayload: { type: ["string", "null"] },
        multipart: { type: "boolean" },
      }),
    }),
  },
);
operation(
  "/api/app-hub/releases/{releaseId}/finalize",
  "post",
  "Verify reserved private object and queue independent validation",
  { body: object({}) },
);
operation(
  "/api/app-hub/releases/{releaseId}/validation",
  "get",
  "Read validation status with a write-scoped release credential",
);
for (const action of ["approve", "publish", "archive"])
  operation(
    `/api/app-hub/releases/{releaseId}/${action}`,
    "post",
    `${action} release subject to lifecycle and authorization gates`,
    { body: object({}) },
  );
operation(
  "/api/app-hub/releases/{releaseId}/schedule",
  "post",
  "Schedule an approved release; publish-due must be invoked by an authorized scheduler",
  { body: object({ scheduled_at: { type: "string", format: "date-time" } }) },
);
operation(
  "/api/app-hub/releases/{releaseId}/withdraw",
  "post",
  "Withdraw without deleting metadata or artifacts",
  { body: object({ reason: str }) },
);
operation(
  "/api/app-hub/releases/{releaseId}/promote",
  "post",
  "Offer an existing validated published artifact in another authorized channel",
  { body: object({ channel }) },
);
operation(
  "/api/app-hub/publish-due",
  "post",
  "Publish due scheduled releases in credential organization and permitted channels",
  { body: object({}) },
);
operation(
  "/api/app-hub/keys",
  "get",
  "List organization credential metadata; hashes and secrets excluded",
);
operation(
  "/api/app-hub/keys",
  "post",
  "Create a hashed expiring credential; token returned only once",
  {
    created: true,
    body: object({
      name: str,
      application_id: { type: "string", format: "uuid" },
      scopes: {
        type: "array",
        items: {
          type: "string",
          enum: ["read", "write", "publish", "worker", "credentials"],
        },
      },
      channels: { type: "array", items: channel },
      days: { type: "integer", minimum: 1, maximum: 90 },
    }),
  },
);
operation(
  "/api/app-hub/keys/{keyId}",
  "delete",
  "Revoke credential immediately",
);
operation(
  "/api/app-hub/worker/claim",
  "post",
  "Key-only: claim the next queued job for ten minutes",
  { body: object({}) },
);
operation(
  "/api/app-hub/worker/{jobId}/download",
  "get",
  "Key-only: stream the claimed private APK",
  {
    binary: "application/vnd.android.package-archive",
    parameters: [
      { name: "X-Hub-Claim", in: "header", required: true, schema: str },
    ],
  },
);
operation(
  "/api/app-hub/worker/{jobId}/result",
  "post",
  "Key-only: submit independently verified APK metadata",
  {
    parameters: [
      { name: "X-Hub-Claim", in: "header", required: true, schema: str },
    ],
    body: object({
      packageName: str,
      versionName: str,
      versionCode: { type: "integer" },
      minimumSdkVersion: { type: "integer" },
      sizeBytes: { type: "integer" },
      sha256: str,
      signingCertificateSha256: str,
      signatureVerified: { type: "boolean" },
      debuggable: { type: "boolean" },
      architectures: { type: "array", items: str },
    }),
  },
);
const spec = {
  openapi: "3.1.0",
  info: {
    title: "CEL3 App Hub API",
    version: "1.0.0",
    description:
      "Private responses are never cached. Cookie-authenticated mutations require an exact same-origin Origin header. Bearer credentials must be scoped to the requested organization, application, action and channel. App Hub administrative paths are separate from the versioned client API.",
  },
  servers: [
    {
      url: "https://cel3interactive.com",
      description:
        "Initial host; deployment and infrastructure activation required",
    },
    {
      url: "http://localhost:3000",
      description: "Local web development (Android clients require HTTPS)",
    },
  ],
  paths,
  components: {
    securitySchemes: {
      bearer: { type: "http", scheme: "bearer" },
      adminCookie: { type: "apiKey", in: "cookie", name: "cel3_admin_session" },
    },
    schemas: {
      Error: object({ error: object({ code: str, message: str }) }),
      ApplicationInput: {
        ...object(
          Object.fromEntries(
            [
              "slug",
              "name",
              "subtitle",
              "description",
              "publisher",
              "category",
              "visibility",
              "status",
              "package_name",
              "launch_url",
              "support_url",
              "privacy_url",
              "documentation_url",
              "icon_url",
              "video_url",
            ].map((n) => [n, str]),
          ),
        ),
        properties: {
          ...Object.fromEntries(
            [
              "slug",
              "name",
              "subtitle",
              "description",
              "publisher",
              "category",
              "visibility",
              "status",
              "package_name",
              "launch_url",
              "support_url",
              "privacy_url",
              "documentation_url",
              "icon_url",
              "video_url",
            ].map((n) => [n, str]),
          ),
          platform: { type: "string", enum: ["android", "web"] },
          features: { type: "array", items: str },
          screenshots: { type: "array", items: str },
        },
      },
      ReleaseInput: {
        ...object({
          version_name: str,
          version_code: { type: "integer", minimum: 1, maximum: 2100000000 },
          channel,
          release_notes: { type: "array", items: str },
          required: { type: "boolean" },
          minimum_app_version: { type: "integer", minimum: 0 },
        }),
        required: ["version_name", "version_code"],
      },
      UpdateResponse: object({
        schemaVersion: { type: "integer", const: 1 },
        appId: str,
        platform: { type: "string", const: "android" },
        updateAvailable: { type: "boolean" },
        release: { type: "object" },
        signedManifest: object({
          keyId: str,
          payload: {
            type: "string",
            contentEncoding: "base64",
            description:
              "Exact UTF-8 JSON bytes signed using Ed25519; contains expiry, application, channel and release artifact metadata",
          },
          signature: { type: "string", contentEncoding: "base64" },
        }),
      }),
    },
  },
};
mkdirSync("public/app-hub", { recursive: true });
writeFileSync(
  "public/app-hub/openapi.json",
  JSON.stringify(spec, null, 2) + "\n",
);
console.log(
  `Generated ${Object.keys(paths).length} documented App Hub API paths.`,
);
