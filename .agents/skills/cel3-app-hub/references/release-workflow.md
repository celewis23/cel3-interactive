# Release workflow

Use `../assets/github-release.yml` as an internal-draft template after adapting the actual Gradle wrapper/task/output and defining scoped secrets/variables. It calls the real reusable workflow at a verified committed revision. It does not configure protections or publish automatically.

Read current official reusable app-hub-android-release.yml, publish/validator workflows and scripts/app-hub/{pipeline,publish,apk-validation,worker}.mjs. Pin an actual committed revision containing the inspected features; working tree may differ. Reusable workflow expects app Gradle wrapper/task/path; adapt actual host setup.

Pipeline extracts actual package/version/SDK/ABI/cert/hash/size, drafts, reserves upload, uses @vercel/blob/client private multipart token handler, finalizes, optionally waits for independent validation. It never publishes. Env: HUB_PUBLIC_ORIGIN, HUB_APPLICATION_ID, HUB_CHANNEL, HUB_APK_PATH, HUB_RELEASE_NOTES, HUB_PUBLISHER_KEY, HUB_WAIT_FOR_VALIDATION; tools HUB_AAPT and HUB_APKSIGNER or HUB_APKSIGNER_JAR plus JAVA_HOME. No hand-built storage URLs.

Test app/migrations, build nondebuggable, sign/verify first. Tags/manual may make internal drafts; commits must not publish stable. Configure actual protected signing/publisher and separate approver reviewers/secrets; a YAML environment name alone is not review enforcement. Production publication needs explicit authorization. There is no operational remote announcement API after publication.

Use existing authorized isolated organization worker, passing only worker credential/toolchain, never web/database/admin secrets to parsers. App-scoped worker auth is unsupported. Do not enable recurring workers implicitly. VersionCode uniqueness is per app/platform: inspect prior drafts before retrying failures. Do not overwrite immutable artifacts. Withdraw bad release; correct with greater-code same-signer release. Beta→stable waits for higher code rather than downgrade.
