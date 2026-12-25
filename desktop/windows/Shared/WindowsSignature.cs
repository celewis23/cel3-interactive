using System.Diagnostics;
using System.Text.Json;

namespace Cel3.Desktop;

internal static class WindowsSignature
{
    public static async Task Verify(string path, string expected)
    {
        if (!System.Text.RegularExpressions.Regex.IsMatch(expected, "^[a-f0-9]{64}$")) throw new InvalidDataException("Missing Windows publisher identity");
        var start = new ProcessStartInfo(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.System), "WindowsPowerShell", "v1.0", "powershell.exe")) { UseShellExecute = false, CreateNoWindow = true, RedirectStandardOutput = true, RedirectStandardError = true };
        start.ArgumentList.Add("-NoProfile"); start.ArgumentList.Add("-NonInteractive"); start.ArgumentList.Add("-Command");
        start.ArgumentList.Add("$s=Get-AuthenticodeSignature -LiteralPath $env:CEL3_INSTALLER_PATH; $h=$null; if($s.SignerCertificate){$h=([BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash($s.SignerCertificate.RawData))).Replace('-','').ToLowerInvariant()}; @{status=[string]$s.Status;sha256=$h}|ConvertTo-Json -Compress");
        start.Environment["CEL3_INSTALLER_PATH"] = path;
        using var process = Process.Start(start)!;
        using var deadline = new CancellationTokenSource(TimeSpan.FromSeconds(45));
        var output = await process.StandardOutput.ReadToEndAsync(deadline.Token); await process.WaitForExitAsync(deadline.Token);
        using var result = JsonDocument.Parse(output);
        if (process.ExitCode != 0 || result.RootElement.GetProperty("status").GetString() != "Valid" || result.RootElement.GetProperty("sha256").GetString() != expected) throw new InvalidDataException("Windows publisher signature verification failed");
    }
}
