using System.Security.Cryptography;
using System.Text.Json;
using Org.BouncyCastle.Crypto.Parameters;
using Org.BouncyCastle.Crypto.Signers;
using Org.BouncyCastle.Security;

namespace Cel3.Desktop;

internal sealed record WindowsRelease(string Id, int Code, string VersionName, string Notes, string DownloadUrl, long Size, string Sha256, string SignatureStatus, string? Certificate);

internal static class WindowsUpdates
{
    const string KeyId = "cel3-production-2026-12";
    const string PublicKey = "MCowBQYDK2VwAyEAWYpuiV1J78J8vtXt49NWjodQm5VBQdfQx+Qv8ndw3Ms=";
    public static WindowsRelease Verify(JsonElement envelope, string trustedKey = PublicKey, string trustedKeyId = KeyId)
    {
        if (envelope.GetProperty("keyId").GetString() != trustedKeyId) throw new InvalidDataException("Unknown publisher key");
        var payload = Convert.FromBase64String(envelope.GetProperty("payload").GetString()!);
        if (payload.Length > 131072) throw new InvalidDataException("Update manifest is too large");
        var signer = new Ed25519Signer(); signer.Init(false, (Ed25519PublicKeyParameters)PublicKeyFactory.CreateKey(Convert.FromBase64String(trustedKey)));
        signer.BlockUpdate(payload, 0, payload.Length);
        if (!signer.VerifySignature(Convert.FromBase64String(envelope.GetProperty("signature").GetString()!))) throw new InvalidDataException("Update manifest signature is invalid");
        using var document = JsonDocument.Parse(payload); var root = document.RootElement;
        if (root.GetProperty("schemaVersion").GetInt32() != 2 || root.GetProperty("appId").GetString() != AppIdentity.Slug || root.GetProperty("platform").GetString() != "windows") throw new InvalidDataException("Wrong update application");
        var now = DateTimeOffset.UtcNow; var issued = root.GetProperty("issuedAt").GetDateTimeOffset(); var expires = root.GetProperty("expiresAt").GetDateTimeOffset();
        if (expires <= now || issued > now.AddSeconds(120) || expires > issued.AddMinutes(15)) throw new InvalidDataException("Expired update manifest");
        var release = root.GetProperty("release"); var artifact = release.GetProperty("artifact");
        var code = release.GetProperty("versionCode").GetInt32();
        if (release.GetProperty("packageName").GetString() != AppIdentity.Id || release.GetProperty("channel").GetString() != "stable" || code <= AppIdentity.VersionCode || release.GetProperty("minimumWindowsBuild").GetInt32() > Environment.OSVersion.Version.Build || !release.GetProperty("architectures").EnumerateArray().Any(a => a.GetString() == "x64")) throw new InvalidDataException("Incompatible update");
        var url = artifact.GetProperty("downloadUrl").GetString()!; var hash = artifact.GetProperty("sha256").GetString()!; var size = artifact.GetProperty("sizeBytes").GetInt64(); var id = release.GetProperty("id").GetString()!;
        var status = artifact.GetProperty("authenticodeStatus").GetString()!;
        if (!AppIdentity.Trusted(new Uri(url)) || !System.Text.RegularExpressions.Regex.IsMatch(hash, "^[a-f0-9]{64}$") || size < 1 || size > 536870912 || !Guid.TryParse(id, out _) || artifact.GetProperty("installerFormat").GetString() != "msi" || !new[] { "unsigned", "valid" }.Contains(status)) throw new InvalidDataException("Invalid installer metadata");
        return new WindowsRelease(id, code, release.GetProperty("versionName").GetString()!, string.Join(Environment.NewLine, release.GetProperty("releaseNotes").EnumerateArray().Select(n => n.GetString())), url, size, hash, status, artifact.TryGetProperty("signingCertificateSha256", out var certificate) && certificate.ValueKind == JsonValueKind.String ? certificate.GetString() : null);
    }
    public static async Task<WindowsRelease?> Check()
    {
        var token = AppIdentity.Owner ? DeviceVault.Read() : null;
        var path = $"/api/v1/apps/{AppIdentity.Slug}/updates?platform=windows&channel=stable&versionCode={AppIdentity.VersionCode}&osBuild={Environment.OSVersion.Version.Build}&architecture=x64";
        using var response = await ApiClient.Send(path, HttpMethod.Get, token is null ? null : "device_" + token);
        response.EnsureSuccessStatusCode();
        var text = await response.Content.ReadAsStringAsync(); if (text.Length > 262144) throw new InvalidDataException("Update response is too large");
        using var data = JsonDocument.Parse(text);
        return data.RootElement.GetProperty("updateAvailable").GetBoolean() ? Verify(data.RootElement.GetProperty("signedManifest")) : null;
    }
    public static async Task VerifyFile(string file, WindowsRelease release, CancellationToken cancellation = default)
    {
        if (new FileInfo(file).Length != release.Size) throw new InvalidDataException("Installer size mismatch");
        await using var stream = File.OpenRead(file);
        if (Convert.ToHexStringLower(await SHA256.HashDataAsync(stream, cancellation)) != release.Sha256) throw new InvalidDataException("Installer checksum mismatch");
        if (release.SignatureStatus == "valid") await WindowsSignature.Verify(file, release.Certificate!);
    }
    public static async Task<string> Download(WindowsRelease release, IProgress<int> progress, CancellationToken cancellation)
    {
        var directory = Path.Combine(AppIdentity.DataDirectory, "Updates"); Directory.CreateDirectory(directory);
        var file = Path.Combine(directory, "update-" + release.Id + ".msi"); var token = AppIdentity.Owner ? DeviceVault.Read() : null;
        try
        {
            using var response = await ApiClient.Send(release.DownloadUrl, HttpMethod.Get, token is null ? null : "device_" + token, cancellation: cancellation);
            response.EnsureSuccessStatusCode();
            await using (var input = await response.Content.ReadAsStreamAsync(cancellation))
            await using (var output = File.Create(file))
            {
                var buffer = new byte[81920]; long total = 0; int count;
                while ((count = await input.ReadAsync(buffer, cancellation)) != 0)
                {
                    total += count; if (total > release.Size) throw new InvalidDataException("Installer exceeds verified size");
                    await output.WriteAsync(buffer.AsMemory(0, count), cancellation); progress.Report((int)(total * 100 / release.Size));
                }
            }
            await VerifyFile(file, release, cancellation); return file;
        }
        catch { if (File.Exists(file)) File.Delete(file); throw; }
    }
}
