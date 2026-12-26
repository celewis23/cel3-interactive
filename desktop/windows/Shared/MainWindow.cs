using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System.Diagnostics;
using System.Text.Json;

namespace Cel3.Desktop;

internal sealed class MainWindow : Form
{
    readonly WebView2 web = new() { Dock = DockStyle.Fill };
    readonly NotifyIcon tray = new();
    readonly System.Windows.Forms.Timer timer = new() { Interval = 30000 };
    readonly ToolStripStatusLabel status = new("Connecting…");
    readonly bool smoke;
    bool exiting, busy, renewing, signingOut, alerts, updateBalloon;
    int generation;
    string lastAlertPath = AppIdentity.StartPath;
    DateTime lastUpdateCheck = DateTime.MinValue;

    public MainWindow(bool smokeTest = false)
    {
        smoke = smokeTest;
        Text = AppIdentity.Name; Width = 1280; Height = 860; MinimumSize = new Size(760, 560);
        StartPosition = FormStartPosition.CenterScreen;
        using var icon = typeof(MainWindow).Assembly.GetManifestResourceStream("cel3.ico");
        Icon = icon is null ? SystemIcons.Application : new Icon(icon);
        if (smoke) { Opacity = 0; ShowInTaskbar = false; }
        var menu = new MenuStrip();
        menu.Items.Add("Home", null, (_, _) => Navigate(AppIdentity.StartPath));
        menu.Items.Add("Messages", null, (_, _) => Navigate(AppIdentity.StartPath + "/messages"));
        menu.Items.Add("Software updates", null, (_, _) => new UpdateWindow(this).ShowDialog(this));
        var alertItem = new ToolStripMenuItem("Desktop alerts") { CheckOnClick = true };
        var settings = Path.Combine(AppIdentity.DataDirectory, "alerts.enabled");
        alerts = File.Exists(settings); alertItem.Checked = alerts;
        alertItem.CheckedChanged += (_, _) => { alerts = alertItem.Checked; Directory.CreateDirectory(AppIdentity.DataDirectory); if (alerts) File.WriteAllText(settings, "enabled"); else if (File.Exists(settings)) File.Delete(settings); status.Text = alerts ? "Alerts are on while this app is running." : "Desktop alerts are off."; };
        menu.Items.Add(alertItem);
        menu.Items.Add("Sign out", null, async (_, _) => await SignOut());
        menu.Items.Add("Quit", null, (_, _) => { exiting = true; Close(); });
        var strip = new StatusStrip(); strip.Items.Add(status);
        Controls.Add(web); Controls.Add(menu); Controls.Add(strip); MainMenuStrip = menu;
        var trayMenu = new ContextMenuStrip();
        trayMenu.Items.Add("Open " + AppIdentity.Name, null, (_, _) => Reveal());
        trayMenu.Items.Add("Software updates", null, (_, _) => { Reveal(); new UpdateWindow(this).ShowDialog(this); });
        trayMenu.Items.Add("Quit", null, (_, _) => { exiting = true; Close(); });
        tray.Icon = Icon; tray.Text = AppIdentity.Name; tray.ContextMenuStrip = trayMenu; tray.Visible = !smoke;
        tray.DoubleClick += (_, _) => Reveal();
        tray.BalloonTipClicked += (_, _) => { Reveal(); if (updateBalloon) new UpdateWindow(this).ShowDialog(this); else Navigate(lastAlertPath); };
        timer.Tick += async (_, _) => await RefreshAlerts();
        Shown += async (_, _) => await Initialize();
        FormClosing += (_, e) => { if (!exiting && !smoke && e.CloseReason == CloseReason.UserClosing) { e.Cancel = true; Hide(); status.Text = "Running in the notification area. Choose Quit to exit."; } };
        FormClosed += (_, _) => { timer.Stop(); tray.Dispose(); web.Dispose(); };
    }

    async Task Initialize()
    {
        try
        {
            Directory.CreateDirectory(AppIdentity.DataDirectory);
            void Trace(string stage) { if (smoke) File.AppendAllText(Path.Combine(AppIdentity.DataDirectory, "smoke-stages.txt"), stage + Environment.NewLine); }
            Trace("creating-environment");
            var environment = await CoreWebView2Environment.CreateAsync(null, Path.Combine(AppIdentity.DataDirectory, "WebView2"));
            Trace("environment-ready");
            await web.EnsureCoreWebView2Async(environment);
            Trace("webview-ready");
            web.CoreWebView2.Settings.AreHostObjectsAllowed = false;
            web.CoreWebView2.Settings.IsWebMessageEnabled = false;
            web.CoreWebView2.Settings.AreDevToolsEnabled = false;
            web.CoreWebView2.Settings.IsStatusBarEnabled = false;
            web.CoreWebView2.NavigationStarting += (_, e) => { if (!Uri.TryCreate(e.Uri, UriKind.Absolute, out var uri) || !AppIdentity.Trusted(uri)) { e.Cancel = true; OpenExternal(e.Uri); } };
            web.CoreWebView2.NewWindowRequested += (_, e) => { e.Handled = true; OpenExternal(e.Uri); };
            web.CoreWebView2.PermissionRequested += (_, e) => e.State = CoreWebView2PermissionState.Deny;
            web.CoreWebView2.AddWebResourceRequestedFilter(AppIdentity.Origin + "/api/*/auth/logout", CoreWebView2WebResourceContext.All);
            web.CoreWebView2.WebResourceRequested += async (_, e) =>
            {
                if (e.Request.Method == "POST" && (e.Request.Uri == AppIdentity.Origin + "/api/admin/auth/logout" || e.Request.Uri == AppIdentity.Origin + "/api/portal/auth/logout"))
                {
                    signingOut = true; generation++;
                    try { await ApiClient.SignOut(); } catch { }
                }
            };
            web.CoreWebView2.NavigationCompleted += async (_, e) =>
            {
                if (smoke)
                {
                    File.WriteAllText(Path.Combine(AppIdentity.DataDirectory, "smoke-result.json"), JsonSerializer.Serialize(new { success = e.IsSuccess, title = web.CoreWebView2.DocumentTitle, source = web.Source?.AbsoluteUri, nodeBridge = false }));
                    exiting = true; Close(); return;
                }
                status.Text = e.IsSuccess ? AppIdentity.Name + " · " + AppIdentity.Version : "Unable to connect. Use Home to retry; saved sign-in is retained.";
                await PairOrRenew();
            };
            // SPA navigations also need to enroll after the login/PIN flow completes.
            web.CoreWebView2.SourceChanged += async (_, _) => { if (!smoke) await PairOrRenew(); };
            if (!smoke) { try { await RenewCookie(); } catch { status.Text = "Offline. Saved sign-in is retained; use Home to retry."; } }
            Navigate(AppIdentity.StartPath);
            Trace("navigation-requested");
            if (!smoke) timer.Start();
        }
        catch (Exception error)
        {
            status.Text = "Unable to start the Windows app.";
            if (smoke) { File.WriteAllText(Path.Combine(AppIdentity.DataDirectory, "smoke-result.json"), JsonSerializer.Serialize(new { success = false, error = error.GetType().Name })); exiting = true; Close(); }
            else MessageBox.Show(this, "The app needs Microsoft Edge WebView2 Runtime. If it is already installed, check your connection and try Home again.\n\n" + error.Message, AppIdentity.Name, MessageBoxButtons.OK, MessageBoxIcon.Information);
        }
    }

    async Task RenewCookie()
    {
        var cookie = await ApiClient.RestoreSession();
        if (cookie is null) return;
        var first = cookie.Split(';')[0]; var separator = first.IndexOf('=');
        if (separator < 1 || first[..separator] != AppIdentity.CookieName) throw new InvalidDataException("Unexpected sign-in cookie");
        var saved = web.CoreWebView2.CookieManager.CreateCookie(AppIdentity.CookieName, first[(separator + 1)..], "cel3interactive.com", "/");
        saved.IsHttpOnly = true; saved.IsSecure = true; saved.SameSite = CoreWebView2CookieSameSiteKind.Lax; saved.Expires = DateTime.UtcNow.AddHours(24);
        web.CoreWebView2.CookieManager.AddOrUpdateCookie(saved);
    }

    async Task PairOrRenew()
    {
        if (busy || renewing || web.Source is null || !AppIdentity.Trusted(web.Source)) return;
        var path = web.Source.AbsolutePath;
        var authPage = path.StartsWith("/admin/login") || path.StartsWith("/admin/pin") || path.StartsWith("/portal/auth/");
        if (authPage)
        {
            if (!signingOut && DeviceVault.Read() is not null)
            {
                renewing = true;
                try { await RenewCookie(); if (DeviceVault.Read() is not null) Navigate(AppIdentity.StartPath); } catch { status.Text = "Unable to renew sign-in while offline. Use Home to retry."; }
                finally { renewing = false; }
            }
            return;
        }
        if (!path.StartsWith(AppIdentity.StartPath)) return;
        signingOut = false; busy = true; var current = generation;
        try
        {
            if (DeviceVault.Read() is null)
            {
                var cookies = await web.CoreWebView2.CookieManager.GetCookiesAsync(AppIdentity.Origin);
                await ApiClient.Enroll(string.Join("; ", cookies.Select(c => c.Name + "=" + c.Value)));
                if (current != generation) { try { await ApiClient.SignOut(); } catch { } return; }
                if (DeviceVault.Read() is not null) { await RenewCookie(); status.Text = "Signed in on this Windows device. Enable Desktop alerts for messages and requests."; }
            }
        }
        catch { status.Text = "Unable to save device sign-in yet. Your web session is still available; try Home again."; }
        finally { busy = false; }
    }

    async Task RefreshAlerts()
    {
        if (busy || exiting) return;
        var token = DeviceVault.Read(); if (token is null) return;
        busy = true; var current = generation;
        try
        {
            if (alerts)
            {
                using var response = await ApiClient.Send("/api/mobile/notifications", HttpMethod.Get, token);
                if (response.StatusCode is System.Net.HttpStatusCode.Unauthorized or System.Net.HttpStatusCode.Forbidden) { DeviceVault.Clear(); status.Text = "Sign-in was revoked. Open Home and sign in again."; return; }
                response.EnsureSuccessStatusCode();
                using var data = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
                if (current != generation) return;
                var items = data.RootElement.GetProperty("notifications").EnumerateArray().ToArray();
                string? ItemId(JsonElement item) => item.TryGetProperty("key", out var key) ? key.GetString() : item.TryGetProperty("_id", out var id) ? id.GetString() : null;
                long Timestamp(JsonElement item) => DateTimeOffset.TryParse(item.TryGetProperty("timestamp", out var time) ? time.GetString() : item.TryGetProperty("createdAt", out var created) ? created.GetString() : null, out var parsed) ? parsed.ToUnixTimeMilliseconds() : 0;
                var history = new AlertHistory(Path.Combine(AppIdentity.DataDirectory, "message-alert-history.json"), token);
                var fresh = history.Observe(items.Select(item => new AlertItem(ItemId(item) ?? "", Timestamp(item), item.TryGetProperty("isRead", out var read) && read.GetBoolean())), (response.Headers.Date ?? DateTimeOffset.UtcNow).ToUnixTimeMilliseconds());
                foreach (var item in items)
                {
                    var id = ItemId(item);
                    if (id is null || !fresh.Contains(id) || current != generation) continue;
                    updateBalloon = false;
                    lastAlertPath = item.TryGetProperty("href", out var href) ? href.GetString()! : item.TryGetProperty("linkUrl", out var link) ? link.GetString()! : AppIdentity.StartPath;
                    tray.ShowBalloonTip(10000, item.GetProperty("title").GetString() ?? AppIdentity.Name, item.GetProperty("body").GetString() ?? "You have a new notification.", ToolTipIcon.Info);
                }
            }
            if (DateTime.UtcNow - lastUpdateCheck > TimeSpan.FromHours(6))
            {
                lastUpdateCheck = DateTime.UtcNow;
                var release = await WindowsUpdates.Check();
                if (release is not null && current == generation && new AlertHistory(Path.Combine(AppIdentity.DataDirectory, "update-alert-history.json"), AppIdentity.Id).AnnounceUpdate(release.Code))
                {
                    updateBalloon = true;
                    lastAlertPath = AppIdentity.StartPath;
                    tray.ShowBalloonTip(15000, AppIdentity.Name + " update available", "Version " + release.VersionName + ". Open Software updates to review and install, or keep working.", ToolTipIcon.Info);
                }
            }
        }
        catch { /* Temporary network failure never deletes a credential or interrupts work. */ }
        finally { busy = false; }
    }

    async Task SignOut()
    {
        signingOut = true; generation++;
        try { await ApiClient.SignOut(); } catch { }
        if (web.CoreWebView2 is not null)
        {
            web.CoreWebView2.CookieManager.DeleteAllCookies();
            await web.CoreWebView2.Profile.ClearBrowsingDataAsync(CoreWebView2BrowsingDataKinds.Cookies);
            Navigate(AppIdentity.StartPath);
        }
        status.Text = "Signed out of this Windows device.";
    }
    void Navigate(string path) { if (web.CoreWebView2 is not null && AppIdentity.TrustedPath(path)) web.CoreWebView2.Navigate(AppIdentity.Origin + path); }
    void OpenExternal(string address)
    {
        if (smoke || !Uri.TryCreate(address, UriKind.Absolute, out var uri) || !new[] { "https", "mailto", "tel" }.Contains(uri.Scheme) || !string.IsNullOrEmpty(uri.UserInfo)) return;
        if (MessageBox.Show(this, "Open this link in your default application?\n\n" + uri.Host, AppIdentity.Name, MessageBoxButtons.YesNo) == DialogResult.Yes) Process.Start(new ProcessStartInfo(address) { UseShellExecute = true });
    }
    void Reveal() { Show(); WindowState = FormWindowState.Normal; Activate(); }
    public void ExitForUpdate() { exiting = true; Close(); }
}
