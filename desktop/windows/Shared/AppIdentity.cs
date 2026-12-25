using System.Reflection;

namespace Cel3.Desktop;

internal static class AppIdentity
{
#if OWNER_CONSOLE
    public const bool Owner = true;
    public const string Name = "CEL3 Owner Console";
    public const string Id = "com.cel3.console.windows";
    public const string Slug = "cel3-console-windows";
    public const string StartPath = "/admin";
#else
    public const bool Owner = false;
    public const string Name = "CEL3 Client Portal";
    public const string Id = "com.cel3.portal.windows";
    public const string Slug = "cel3-client-portal-windows";
    public const string StartPath = "/portal";
#endif
    public const string Origin = "https://cel3interactive.com";
    public static string Kind => Owner ? "owner" : "client";
    public static string CookieName => Owner ? "cel3_admin_session" : "cel3_portal_session";
    public static string Version => Assembly.GetExecutingAssembly().GetCustomAttribute<AssemblyInformationalVersionAttribute>()!.InformationalVersion;
    public static int VersionCode => int.Parse(Assembly.GetExecutingAssembly().GetCustomAttributes<AssemblyMetadataAttribute>().Single(a => a.Key == "CEL3.VersionCode").Value!);
    public static string DataDirectory { get; set; } = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "CEL3Interactive", Id);
    public static bool Trusted(Uri? uri) => uri is not null && uri.Scheme == "https" && uri.Host == "cel3interactive.com" && uri.IsDefaultPort && string.IsNullOrEmpty(uri.UserInfo);
    public static bool TrustedPath(string? path) => path is not null && (path == StartPath || path.StartsWith(StartPath + "/", StringComparison.Ordinal) || path.StartsWith(StartPath + "?", StringComparison.Ordinal)) && Uri.TryCreate(new Uri(Origin), path, out var uri) && Trusted(uri) && !path.Contains("..") && !path.Contains('\\');
}
