using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace Cel3.Desktop;

internal sealed record AlertItem(string Id, long Timestamp, bool IsRead);
internal sealed class AlertHistory
{
    internal sealed class State
    {
        public string Scope { get; set; } = "";
        public bool Initialized { get; set; }
        public long Baseline { get; set; }
        public Dictionary<string, long> Seen { get; set; } = [];
        public int AnnouncedUpdateCode { get; set; }
    }
    readonly string file;
    readonly State state;
    static string Hash(string value) => Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(value)));
    public AlertHistory(string filePath, string scope)
    {
        file = filePath; var hashed = Hash(scope);
        try
        {
            state = File.Exists(file) && new FileInfo(file).Length < 2097152 ? JsonSerializer.Deserialize<State>(File.ReadAllText(file)) ?? new() : new();
            if (state.Scope != hashed || state.Seen is null) state = new();
        }
        catch (JsonException) { state = new(); }
        state.Scope = hashed;
    }
    public HashSet<string> Observe(IEnumerable<AlertItem> items, long serverTime)
    {
        var fresh = new HashSet<string>(); var initialized = state.Initialized;
        if (!initialized) state.Baseline = serverTime;
        var changed = !initialized;
        foreach (var item in items)
        {
            if (string.IsNullOrEmpty(item.Id) || item.Id.Length > 1024) continue;
            var key = Hash(item.Id);
            if (state.Seen.ContainsKey(key)) continue;
            if (initialized && !item.IsRead && item.Timestamp > state.Baseline) fresh.Add(item.Id);
            state.Seen[key] = item.Timestamp; changed = true;
        }
        if (state.Seen.Count > 4096)
        {
            foreach (var entry in state.Seen.OrderBy(p => p.Value).Take(state.Seen.Count - 4096).ToArray())
            { state.Baseline = Math.Max(state.Baseline, entry.Value); state.Seen.Remove(entry.Key); }
        }
        state.Initialized = true;
        if (changed) Save(); // Save before handing items to the OS, including after an app restart.
        return fresh;
    }
    public bool AnnounceUpdate(int code)
    {
        if (code <= Math.Max(AppIdentity.VersionCode, state.AnnouncedUpdateCode)) return false;
        state.AnnouncedUpdateCode = code; Save(); return true;
    }
    void Save()
    {
        Directory.CreateDirectory(Path.GetDirectoryName(file)!);
        var temporary = file + ".new";
        File.WriteAllText(temporary, JsonSerializer.Serialize(state)); File.Move(temporary, file, true);
    }
}
