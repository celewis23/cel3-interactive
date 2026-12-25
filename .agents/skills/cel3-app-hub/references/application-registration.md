# Registration

GET authorized registry, match real slug/platform, inspect package/signers/releases before mutation. Reuse existing draft; app-scoped keys cannot create apps. Current platform enum android|web|windows; visibility public|private|internal; status draft|available|beta|coming_soon|discontinued|archived.

Actual fields: slug,name,subtitle,description,publisher,category,package_name,launch_url,support_url,privacy_url,documentation_url,icon_url,features,screenshots,video_url. Extract package/version/minSDK/ABI with aapt, signer with apksigner verify --verbose --print-certs. Minimum OS/ABI are artifact metadata. Register exact certificate, reconcile prior installs and keep initial listing internal/draft. Do not use a sample app's identity/key.

Use verified support/privacy URLs and actual screenshots. Missing policies/media are gaps, not invented product claims. Media reserves an app-scoped upload, official private Blob token upload, then explicit finalize; inspect actual response shape. Windows MSI releases use the Windows validator and explicit unsigned/Authenticode status. Native iOS/macOS remain unsupported.
