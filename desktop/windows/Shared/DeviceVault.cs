using System.Security.Cryptography;
using System.Text;

namespace Cel3.Desktop;

internal static class DeviceVault
{
    static readonly byte[] Entropy = Encoding.UTF8.GetBytes(AppIdentity.Id + ":device-v1");
    static string TokenFile => Path.Combine(AppIdentity.DataDirectory, "device.bin");
    public static string? Read()
    {
        if (!File.Exists(TokenFile)) return null;
        try
        {
            var token = Encoding.UTF8.GetString(ProtectedData.Unprotect(File.ReadAllBytes(TokenFile), Entropy, DataProtectionScope.CurrentUser));
            return System.Text.RegularExpressions.Regex.IsMatch(token, "^[a-f0-9]{64}$") ? token : null;
        }
        catch (CryptographicException) { return null; }
    }
    public static void Save(string token)
    {
        if (!System.Text.RegularExpressions.Regex.IsMatch(token, "^[a-f0-9]{64}$")) throw new InvalidDataException("Invalid device sign-in");
        Directory.CreateDirectory(AppIdentity.DataDirectory);
        var temporary = TokenFile + ".new";
        File.WriteAllBytes(temporary, ProtectedData.Protect(Encoding.UTF8.GetBytes(token), Entropy, DataProtectionScope.CurrentUser));
        File.Move(temporary, TokenFile, true);
    }
    public static void Clear() { if (File.Exists(TokenFile)) File.Delete(TokenFile); }
}
