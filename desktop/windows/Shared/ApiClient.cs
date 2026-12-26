using System.Net;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;

namespace Cel3.Desktop;

internal static class ApiClient
{
    static readonly HttpClient Client = new(new HttpClientHandler { AllowAutoRedirect = false, UseCookies = false }) { Timeout = TimeSpan.FromSeconds(40) };
    public static async Task<HttpResponseMessage> Send(string path, HttpMethod method, string? token = null, string? cookie = null, object? body = null, CancellationToken cancellation = default)
    {
        var uri = new Uri(new Uri(AppIdentity.Origin), path);
        if (!AppIdentity.Trusted(uri)) throw new InvalidDataException("Untrusted server address");
        var request = new HttpRequestMessage(method, uri);
        request.Headers.Add("Origin", AppIdentity.Origin);
        request.Headers.UserAgent.ParseAdd("CEL3Desktop/" + AppIdentity.Version);
        if (token is not null) request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        if (cookie is not null) request.Headers.Add("Cookie", cookie);
        if (body is not null) request.Content = new StringContent(JsonSerializer.Serialize(body), Encoding.UTF8, "application/json");
        return await Client.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, cancellation);
    }
    public static async Task<string?> RestoreSession()
    {
        var token = DeviceVault.Read();
        if (token is null) return null;
        using var response = await Send("/api/mobile/device", HttpMethod.Get, token);
        if (response.StatusCode is HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden) { DeviceVault.Clear(); return null; }
        response.EnsureSuccessStatusCode();
        var account = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        if (account.RootElement.GetProperty("kind").GetString() != AppIdentity.Kind) throw new InvalidDataException("Wrong app account");
        return response.Headers.TryGetValues("Set-Cookie", out var cookies) ? cookies.Single(c => c.StartsWith(AppIdentity.CookieName + "=")) : null;
    }
    public static async Task Enroll(string cookie)
    {
        if (DeviceVault.Read() is not null) return;
        using var response = await Send("/api/mobile/device", HttpMethod.Post, cookie: cookie, body: new { kind = AppIdentity.Kind });
        if (!response.IsSuccessStatusCode) return;
        using var data = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        var token = data.RootElement.GetProperty("token").GetString()!;
        DeviceVault.Save(token);
        new AlertHistory(Path.Combine(AppIdentity.DataDirectory, "message-alert-history.json"), token).Observe([], (response.Headers.Date ?? DateTimeOffset.UtcNow).ToUnixTimeMilliseconds());
    }
    public static async Task SignOut()
    {
        string? token = null;
        try { token = DeviceVault.Read(); } finally { DeviceVault.Clear(); }
        if (token is not null) { using var response = await Send("/api/mobile/device", HttpMethod.Delete, token); }
    }
}
