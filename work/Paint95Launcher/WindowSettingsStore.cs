using System.Text.Json;

internal sealed record WindowSettings(int Width, int Height, bool RememberSize);

internal static class WindowSettingsStore
{
    internal static readonly JsonSerializerOptions Json = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        PropertyNameCaseInsensitive = true,
    };

    private static readonly WindowSettings Defaults = new(1100, 780, true);
    private static string DirectoryPath => Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Paint95");
    private static string SettingsPath => Path.Combine(DirectoryPath, "window-settings.json");

    internal static bool ValidSize(int width, int height) =>
        width is >= 320 and <= 7680 && height is >= 240 and <= 4320;

    internal static WindowSettings Load()
    {
        try
        {
            var settings = JsonSerializer.Deserialize<WindowSettings>(File.ReadAllText(SettingsPath), Json);
            if (settings is not null && ValidSize(settings.Width, settings.Height)) return settings;
        }
        catch { }
        return Defaults;
    }

    internal static bool Save(WindowSettings settings)
    {
        if (!ValidSize(settings.Width, settings.Height)) return false;
        try
        {
            Directory.CreateDirectory(DirectoryPath);
            File.WriteAllText(SettingsPath, JsonSerializer.Serialize(settings, Json));
            // A newly chosen default takes precedence over the previous remembered size.
            File.WriteAllText(Path.Combine(DirectoryPath, "window-size.json"),
                JsonSerializer.Serialize(new { settings.Width, settings.Height }));
            return true;
        }
        catch { return false; }
    }
}
