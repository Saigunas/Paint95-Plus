using System.Diagnostics;
using System.Net.Http;
using System.Runtime.InteropServices;
using System.Text.Json;
using System.Windows.Forms;

internal static class Program
{
    private const string AppUrl = "http://127.0.0.1:5173/";
    private const int DefaultWidth = 1100;
    private const int DefaultHeight = 780;

    [STAThread]
    private static void Main()
    {
        var executableFolder = AppContext.BaseDirectory;
        var repo = new[]
        {
            Path.GetFullPath(Path.Combine(executableFolder, "..")),
            Path.GetFullPath(Path.Combine(executableFolder, "..", "paint")),
            executableFolder,
        }.FirstOrDefault(candidate => File.Exists(Path.Combine(candidate, "package.json")));
        if (repo is null)
        {
            MessageBox.Show(
                $"Paint95+ could not find the app folder:\n{repo}",
                "Paint95+",
                MessageBoxButtons.OK,
                MessageBoxIcon.Error);
            return;
        }

        Process? server = null;
        if (!IsAppReady()) server = StartApp(repo);
        if (!IsAppReady() && server is null)
        {
            MessageBox.Show(
                "Paint95+ could not start the local app. Make sure Node.js is installed and the project dependencies are available.",
                "Paint95+",
                MessageBoxButtons.OK,
                MessageBoxIcon.Error);
            return;
        }

        var browser = FindBrowser();
        if (browser is null)
        {
            MessageBox.Show(
                "Paint95+ needs Microsoft Edge or Google Chrome to open in its own window.",
                "Paint95+",
                MessageBoxButtons.OK,
                MessageBoxIcon.Error);
            server?.WaitForExit();
            return;
        }

        var size = LoadWindowSize();
        var previousWindows = GetPaintWindows().Select(window => window.Handle).ToHashSet();
        try
        {
            var start = new ProcessStartInfo(browser) { UseShellExecute = true };
            start.ArgumentList.Add($"--app={AppUrl}");
            start.ArgumentList.Add("--new-window");
            start.ArgumentList.Add($"--window-size={size.Width},{size.Height}");
            Process.Start(start);

            var window = WaitForNewPaintWindow(previousWindows);
            if (window != IntPtr.Zero)
            {
                TrackWindowSize(window);
            }
        }
        catch (Exception error)
        {
            MessageBox.Show(
                $"Paint95+ is running, but its app window could not be opened.\n{error.Message}",
                "Paint95+",
                MessageBoxButtons.OK,
                MessageBoxIcon.Error);
        }

        // Keep the hidden launcher alive while it owns the local dev server.
        server?.WaitForExit();
    }

    private static string? FindBrowser()
    {
        var candidates = new[]
        {
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "Microsoft", "Edge", "Application", "msedge.exe"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), "Microsoft", "Edge", "Application", "msedge.exe"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Microsoft", "Edge", "Application", "msedge.exe"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "Google", "Chrome", "Application", "chrome.exe"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), "Google", "Chrome", "Application", "chrome.exe"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Google", "Chrome", "Application", "chrome.exe"),
        };
        return candidates.FirstOrDefault(File.Exists);
    }

    private static Process? StartApp(string repo)
    {
        var npm = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),
            "nodejs",
            "npm.cmd");
        if (!File.Exists(npm)) npm = "npm.cmd";

        var shell = Environment.GetEnvironmentVariable("ComSpec") ?? "cmd.exe";
        var process = Process.Start(new ProcessStartInfo
        {
            FileName = shell,
            Arguments = $"/c \"\"{npm}\" start -- --host 127.0.0.1 --strictPort\"",
            WorkingDirectory = repo,
            UseShellExecute = false,
            CreateNoWindow = true,
            WindowStyle = ProcessWindowStyle.Hidden,
        });
        if (process is null) return null;

        for (var attempt = 0; attempt < 60; attempt++)
        {
            if (IsAppReady()) return process;
            if (process.HasExited) return null;
            Thread.Sleep(500);
        }
        return IsAppReady() ? process : null;
    }

    private static bool IsAppReady()
    {
        try
        {
            using var client = new HttpClient { Timeout = TimeSpan.FromMilliseconds(700) };
            using var response = client.GetAsync(AppUrl).GetAwaiter().GetResult();
            return response.IsSuccessStatusCode;
        }
        catch
        {
            return false;
        }
    }

    private static (int Width, int Height) LoadWindowSize()
    {
        try
        {
            var path = GetWindowSizePath();
            if (File.Exists(path))
            {
                var size = JsonSerializer.Deserialize<WindowSize>(File.ReadAllText(path));
                if (size is { Width: >= 640 and <= 7680, Height: >= 480 and <= 4320 })
                    return (size.Width, size.Height);
            }
        }
        catch
        {
            // Use the default size if the saved setting cannot be read.
        }
        return (DefaultWidth, DefaultHeight);
    }

    private static void TrackWindowSize(IntPtr window)
    {
        while (IsWindow(window))
        {
            if (!IsIconic(window) && !IsZoomed(window) && GetWindowRect(window, out var rect))
            {
                var width = rect.Right - rect.Left;
                var height = rect.Bottom - rect.Top;
                if (width >= 640 && height >= 480)
                {
                    try
                    {
                        var path = GetWindowSizePath();
                        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
                        File.WriteAllText(path, JsonSerializer.Serialize(new WindowSize(width, height)));
                    }
                    catch
                    {
                        // The app still runs if its window size cannot be saved.
                    }
                }
            }
            Thread.Sleep(500);
        }
    }

    private static IntPtr WaitForNewPaintWindow(HashSet<IntPtr> previousWindows)
    {
        for (var attempt = 0; attempt < 80; attempt++)
        {
            var window = GetPaintWindows()
                .FirstOrDefault(candidate => !previousWindows.Contains(candidate.Handle));
            if (window.Handle != IntPtr.Zero) return window.Handle;
            Thread.Sleep(250);
        }
        return IntPtr.Zero;
    }

    private static List<(IntPtr Handle, string Title)> GetPaintWindows()
    {
        var windows = new List<(IntPtr Handle, string Title)>();
        EnumWindows((handle, _) =>
        {
            if (!IsWindowVisible(handle)) return true;
            var title = new System.Text.StringBuilder(512);
            GetWindowText(handle, title, title.Capacity);
            var className = new System.Text.StringBuilder(256);
            GetClassName(handle, className, className.Capacity);
            if (className.ToString().StartsWith("Chrome_WidgetWin", StringComparison.Ordinal) &&
                title.ToString().Contains(" - Paint95+", StringComparison.OrdinalIgnoreCase))
            {
                windows.Add((handle, title.ToString()));
            }
            return true;
        }, IntPtr.Zero);
        return windows;
    }

    private static string GetWindowSizePath() => Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "Paint95",
        "window-size.json");

    private sealed record WindowSize(int Width, int Height);

    private delegate bool EnumWindowsProc(IntPtr handle, IntPtr parameter);

    [StructLayout(LayoutKind.Sequential)]
    private struct Rect
    {
        public int Left;
        public int Top;
        public int Right;
        public int Bottom;
    }

    [DllImport("user32.dll")]
    private static extern bool EnumWindows(EnumWindowsProc callback, IntPtr parameter);

    [DllImport("user32.dll")]
    private static extern bool IsWindowVisible(IntPtr handle);

    [DllImport("user32.dll")]
    private static extern bool IsWindow(IntPtr handle);

    [DllImport("user32.dll")]
    private static extern bool IsIconic(IntPtr handle);

    [DllImport("user32.dll")]
    private static extern bool IsZoomed(IntPtr handle);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern int GetWindowText(IntPtr handle, System.Text.StringBuilder text, int maxCount);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern int GetClassName(IntPtr handle, System.Text.StringBuilder className, int maxCount);

    [DllImport("user32.dll")]
    private static extern bool GetWindowRect(IntPtr handle, out Rect rect);
}
