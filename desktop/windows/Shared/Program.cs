namespace Cel3.Desktop;

internal static class Program
{
    [STAThread]
    static void Main(string[] args)
    {
        ApplicationConfiguration.Initialize();
        if (args.Length == 3 && args[0] == "--apply-update" && int.TryParse(args[2], out var parentId))
        {
            try { var message = UpdateRunner.Run(args[1], parentId).GetAwaiter().GetResult(); if (message is not null) MessageBox.Show(message, AppIdentity.Name + " · Software updates"); }
            catch { MessageBox.Show("Unable to complete the update. Open the app from Start and check Software updates. Your saved sign-in has been kept.", AppIdentity.Name); }
            return;
        }
        if (args.SequenceEqual(new[] { "--uninstall-cleanup" }))
        {
            try { ApiClient.SignOut().Wait(TimeSpan.FromSeconds(5)); } catch { }
            // This path is fixed by the application identity, never installer input.
            try { if (Directory.Exists(AppIdentity.DataDirectory)) Directory.Delete(AppIdentity.DataDirectory, true); } catch { }
            return;
        }
        if (args.Length == 2 && args[0] == "--smoke-test")
        {
            var test = Path.GetFullPath(args[1]);
            if (!test.StartsWith(Path.GetFullPath(AppContext.BaseDirectory), StringComparison.OrdinalIgnoreCase)) throw new ArgumentException("Test profile must stay in the build directory");
            AppIdentity.DataDirectory = test;
            Application.Run(new MainWindow(true));
            return;
        }
        using var mutex = new Mutex(true, "Local\\CEL3." + AppIdentity.Id, out var first);
        if (!first) { MessageBox.Show(AppIdentity.Name + " is already running. Open it from the notification area.", AppIdentity.Name); return; }
        Application.Run(new MainWindow());
    }
}
