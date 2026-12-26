using System.Diagnostics;
using System.Text.Json;

namespace Cel3.Desktop;

internal static class UpdateRunner
{
    static string ExeName => AppIdentity.Owner ? "CEL3.OwnerConsole.exe" : "CEL3.ClientPortal.exe";
    static string InstalledExe => Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", "CEL3 Interactive", AppIdentity.Name, ExeName);
    static string Installer(string id) => Path.Combine(AppIdentity.DataDirectory, "Updates", "update-" + id + ".msi");
    public static void Start(WindowsRelease release, string file)
    {
        if (!Guid.TryParse(release.Id, out _) || Path.GetFullPath(file) != Path.GetFullPath(Installer(release.Id))) throw new InvalidDataException("Unexpected update path");
        // The helper must run from a copy: keeping the installed EXE open would block its replacement.
        var directory = Path.Combine(AppIdentity.DataDirectory, "Updates", "runner-" + release.Id); Directory.CreateDirectory(directory);
        var runner = Path.Combine(directory, ExeName); File.Copy(Environment.ProcessPath!, runner, true);
        var start = new ProcessStartInfo(runner) { UseShellExecute = false, WorkingDirectory = directory };
        start.ArgumentList.Add("--apply-update"); start.ArgumentList.Add(release.Id); start.ArgumentList.Add(Environment.ProcessId.ToString());
        if (Process.Start(start) is null) throw new IOException("Unable to start the update helper");
    }
    internal static async Task<(int? ExitCode, Exception? Error)> Complete(Func<Task> verify, Func<Task<int>> install, Action<int?> reopen)
    {
        int? code = null; Exception? error = null;
        try { await verify(); code = await install(); } catch (Exception e) { error = e; }
        try { reopen(code); } catch (Exception e) { error ??= e; }
        return (code, error);
    }
    public static async Task<string?> Run(string id, int parentId)
    {
        if (!Guid.TryParse(id, out _) || parentId <= 0 || parentId == Environment.ProcessId) return "Invalid update request.";
        WindowsRelease? release = null; bool parentClosed = false, reopened = false, installedVersionMatches = false;
        var result = await Complete(async () =>
        {
            try
            {
                using var parent = Process.GetProcessById(parentId);
                using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(45)); await parent.WaitForExitAsync(timeout.Token);
            }
            catch (ArgumentException) { /* Parent exited before this helper started. */ }
            parentClosed = true;
            release = await WindowsUpdates.Check();
            if (release is null || release.Id != id) throw new InvalidDataException("This update is no longer offered");
            await WindowsUpdates.VerifyFile(Installer(id), release);
        }, async () =>
        {
            var start = new ProcessStartInfo(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.System), "msiexec.exe")) { UseShellExecute = false };
            foreach (var arg in new[] { "/i", Installer(id), "/passive", "/norestart", "/l*v", Path.Combine(AppIdentity.DataDirectory, "Updates", "update-" + id + ".log") }) start.ArgumentList.Add(arg);
            using var installer = Process.Start(start) ?? throw new IOException("Unable to start Windows Installer");
            await installer.WaitForExitAsync(); return installer.ExitCode;
        }, code =>
        {
            if (!parentClosed) return; // Never start a second app if the existing app has not finished closing.
            if (!File.Exists(InstalledExe)) throw new FileNotFoundException("The installed app was not found");
            var info = FileVersionInfo.GetVersionInfo(InstalledExe);
            if (info.ProductName != AppIdentity.Id) throw new InvalidDataException("Wrong installed application");
            installedVersionMatches = release is not null && info.ProductVersion == release.VersionName && info.FilePrivatePart == release.Code;
            // Also reopen the previous app after cancellation or rollback; no sign-out/cleanup is performed.
            reopened = Process.Start(new ProcessStartInfo(InstalledExe) { UseShellExecute = false, WorkingDirectory = Path.GetDirectoryName(InstalledExe)! }) is not null;
        });
        var success = result.Error is null && result.ExitCode == 0 && installedVersionMatches && reopened;
        File.WriteAllText(Path.Combine(AppIdentity.DataDirectory, "Updates", "last-update-result.json"), JsonSerializer.Serialize(new { releaseId = id, installerExitCode = result.ExitCode, appReopened = reopened, installedVersionMatches, success, finishedAt = DateTimeOffset.UtcNow, error = result.Error?.GetType().Name }));
        if (success) return null;
        if (result.ExitCode == 3010 && reopened) return "Windows needs a restart to finish the update. Your app has been reopened and your saved sign-in has been kept.";
        return "The update did not finish successfully" + (result.ExitCode is null ? "." : " (Windows Installer code " + result.ExitCode + ").") + (reopened ? " Your existing app has been reopened. You can retry from Software updates." : " Open the app from Start and retry Software updates.");
    }
}
