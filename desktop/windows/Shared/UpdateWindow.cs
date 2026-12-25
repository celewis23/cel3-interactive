using System.Diagnostics;

namespace Cel3.Desktop;

internal sealed class UpdateWindow : Form
{
    readonly MainWindow parent;
    readonly TextBox notes = new() { Multiline = true, ReadOnly = true, Dock = DockStyle.Fill, ScrollBars = ScrollBars.Vertical };
    readonly Button action = new() { Text = "Check again", AutoSize = true };
    readonly Button cancel = new() { Text = "Cancel download", AutoSize = true, Enabled = false };
    readonly ProgressBar progress = new() { Dock = DockStyle.Bottom };
    WindowsRelease? release;
    string? ready;
    CancellationTokenSource? download;
    bool closed;
    public UpdateWindow(MainWindow owner)
    {
        parent = owner; Text = AppIdentity.Name + " · Software updates"; Width = 540; Height = 400; StartPosition = FormStartPosition.CenterParent;
        var buttons = new FlowLayoutPanel { Dock = DockStyle.Bottom, Height = 44, Padding = new Padding(6) }; var later = new Button { Text = "Not now", AutoSize = true };
        buttons.Controls.AddRange([action, cancel, later]); Controls.Add(notes); Controls.Add(progress); Controls.Add(buttons);
        later.Click += (_, _) => Close(); cancel.Click += (_, _) => download?.Cancel();
        action.Click += async (_, _) => { if (ready is not null) await Install(); else if (release is not null) await Download(); else await Check(); };
        Shown += async (_, _) => await Check(); FormClosed += (_, _) => { closed = true; download?.Cancel(); };
    }
    async Task Check()
    {
        action.Enabled = false; notes.Text = "Checking for compatible Windows updates…";
        try { release = await WindowsUpdates.Check(); if (closed) return; notes.Text = release is null ? "No newer compatible release is available." : "Version " + release.VersionName + Environment.NewLine + Environment.NewLine + release.Notes + Environment.NewLine + Environment.NewLine + "Save your work before installing. Windows will show the installation progress."; action.Text = release is null ? "Check again" : "Download update"; }
        catch { if (!closed) notes.Text = "Unable to check for updates. Check your connection and sign-in, then try again."; }
        finally { if (!closed) action.Enabled = true; }
    }
    async Task Download()
    {
        action.Enabled = false; cancel.Enabled = true; download = new CancellationTokenSource(TimeSpan.FromMinutes(15));
        try { ready = await WindowsUpdates.Download(release!, new Progress<int>(value => { if (!closed) progress.Value = value; }), download.Token); if (!closed) { notes.Text = "The installer matches the signed CEL3 release. Save your work, then choose Install update."; action.Text = "Install update"; } }
        catch (OperationCanceledException) { if (!closed) notes.Text = "Download cancelled. You can retry when ready."; }
        catch { if (!closed) notes.Text = "Unable to download or verify this update. Check your connection and retry."; }
        finally { if (!closed) { action.Enabled = true; cancel.Enabled = false; } }
    }
    async Task Install()
    {
        action.Enabled = false;
        try
        {
            var current = await WindowsUpdates.Check();
            if (current is null || current.Id != release!.Id) { ready = null; await Check(); return; }
            await WindowsUpdates.VerifyFile(ready!, current);
            if (MessageBox.Show(this, "Save your work before continuing. Close this app and start the Windows update installer now?", AppIdentity.Name, MessageBoxButtons.YesNo, MessageBoxIcon.Question) != DialogResult.Yes) return;
            var start = new ProcessStartInfo(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.System), "msiexec.exe")) { UseShellExecute = false };
            start.ArgumentList.Add("/i"); start.ArgumentList.Add(ready!); start.ArgumentList.Add("/passive"); start.ArgumentList.Add("/norestart");
            Process.Start(start); Close(); parent.ExitForUpdate();
        }
        catch { if (!closed) notes.Text = "Unable to authorize or start the installer. Check again before installing."; }
        finally { if (!closed) action.Enabled = true; }
    }
}
