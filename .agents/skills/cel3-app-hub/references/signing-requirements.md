# Signing

Inspect prior signed APKs/distribution history. Hub rejects Android Debug certs and debuggable builds. Preserve actual package/exact compatible signer, increment integer code; never regenerate a production key per build. SDKv1 does not support signer-lineage rotation.

Identity change needs owner authorization and explicit verified external export/reinstall/import plan for incompatible old installs. Future same-key upgrades preserve sandbox. Never uninstall silently or without a verified backup. Private key/password stays outside source/APK in encrypted access-controlled backups with separately recoverable password. Windows DPAPI is profile-bound, not a portable vault backup. Protected CI uses persistent approved key, not a runner debug key. Verify apksigner and independent Hub result. Manifest Ed25519 trust and APK cert are different; review rotations separately.
