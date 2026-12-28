using System.Diagnostics;
using System.IO.Compression;
using System.Net.Sockets;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;
using System.Windows.Forms;

internal static class Program
{
    private const string ResourceName = "Paint95Plus.app.zip";
    // Keep one origin between launches so the app's localStorage settings
    // (themes, layout, canvas size, and the last session) are retained.
    private const int AppPort = 4174;
    private const int DefaultWidth = 1100;
    private const int DefaultHeight = 780;

    [STAThread]
    private static void Main(string[] args)
    {
        Application.SetHighDpiMode(HighDpiMode.PerMonitorV2);
        if (args.Length == 2 && args[0] == "--dev-url" &&
            Uri.TryCreate(args[1], UriKind.Absolute, out var devUrl) && devUrl.IsLoopback)
        {
            OpenAppWindow(devUrl.ToString());
            return;
        }
        byte[] appArchive;
        using (var resource = typeof(Program).Assembly.GetManifestResourceStream(ResourceName))
        {
            if (resource is null)
            {
                ShowError("The Paint95+ app files are missing from this build.");
                return;
            }

            using var buffer = new MemoryStream();
            resource.CopyTo(buffer);
            appArchive = buffer.ToArray();
        }

        var listener = new TcpListener(System.Net.IPAddress.Loopback, AppPort);
        try
        {
            listener.Start();
        }
        catch (Exception error)
        {
            ShowError("Paint95+ could not start its local app server.\n" + error.Message);
            return;
        }

        var port = ((System.Net.IPEndPoint)listener.LocalEndpoint).Port;
        var appUrl = "http://127.0.0.1:" + port + "/";
        _ = ServeRequestsAsync(listener, appArchive);

        try
        {
            OpenAppWindow(appUrl);
        }
        finally
        {
            listener.Stop();
        }
    }

    private static void OpenAppWindow(string appUrl)
    {
        var browser = FindBrowser();
        if (browser is null)
        {
            ShowError("Paint95+ needs Brave, Microsoft Edge, or Google Chrome installed.");
            return;
        }

        var size = LoadWindowSize();
        var position = LoadWindowPosition(size);
        var previousWindows = GetPaintWindows().Select(window => window.Handle).ToHashSet();
        try
        {
            var start = new ProcessStartInfo(browser) { UseShellExecute = true };
            start.ArgumentList.Add("--app=" + appUrl);
            start.ArgumentList.Add("--new-window");
            start.ArgumentList.Add("--window-size=" + size.Width + "," + size.Height);
            if (position is Point origin)
                start.ArgumentList.Add("--window-position=" + origin.X + "," + origin.Y);
            if (Process.Start(start) is null)
                throw new InvalidOperationException("The browser did not start.");

            var window = WaitForNewPaintWindow(previousWindows);
            if (window == IntPtr.Zero)
                throw new InvalidOperationException("The Paint95+ window did not appear.");
            ApplyWindowSize(window, size);
            TrackWindowSize(window);
        }
        catch (Exception error)
        {
            ShowError("Paint95+ could not open its app window.\n" + error.Message);
        }
    }

    private static void ShowError(string message)
    {
        MessageBox.Show(message, "Paint95+", MessageBoxButtons.OK, MessageBoxIcon.Error);
    }

    private static string? FindBrowser()
    {
        var candidates = new[]
        {
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "BraveSoftware", "Brave-Browser", "Application", "brave.exe"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), "BraveSoftware", "Brave-Browser", "Application", "brave.exe"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "BraveSoftware", "Brave-Browser", "Application", "brave.exe"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "Microsoft", "Edge", "Application", "msedge.exe"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), "Microsoft", "Edge", "Application", "msedge.exe"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Microsoft", "Edge", "Application", "msedge.exe"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "Google", "Chrome", "Application", "chrome.exe"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), "Google", "Chrome", "Application", "chrome.exe"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Google", "Chrome", "Application", "chrome.exe"),
        };
        return candidates.FirstOrDefault(File.Exists);
    }

    private static async Task ServeRequestsAsync(TcpListener listener, byte[] appArchive)
    {
        while (true)
        {
            TcpClient client;
            try
            {
                client = await listener.AcceptTcpClientAsync();
            }
            catch (ObjectDisposedException)
            {
                return;
            }
            catch (SocketException)
            {
                return;
            }

            _ = HandleRequestAsync(client, appArchive);
        }
    }

    private static async Task HandleRequestAsync(TcpClient client, byte[] appArchive)
    {
        using (client)
        {
            try
            {
                var stream = client.GetStream();
                using var reader = new StreamReader(stream, Encoding.ASCII, false, 1024, true);
                var requestLine = await reader.ReadLineAsync();
                if (string.IsNullOrWhiteSpace(requestLine))
                    return;

                string? header;
                var contentLength = 0;
                do
                {
                    header = await reader.ReadLineAsync();
                    if (header?.StartsWith("Content-Length:", StringComparison.OrdinalIgnoreCase) == true)
                        int.TryParse(header.Split(':', 2)[1].Trim(), out contentLength);
                } while (!string.IsNullOrEmpty(header));

                var parts = requestLine.Split(' ', 3);
                if (parts.Length < 2)
                {
                    await WriteResponse(stream, 400, "Bad Request", "text/plain", Array.Empty<byte>(), false);
                    return;
                }

                var isHead = parts[0].Equals("HEAD", StringComparison.OrdinalIgnoreCase);
                if (parts[1].Split('?', 2)[0] == "/__paint_window_settings")
                {
                    byte[] settingsBody;
                    if (parts[0] == "GET")
                        settingsBody = JsonSerializer.SerializeToUtf8Bytes(WindowSettingsStore.Load(), WindowSettingsStore.Json);
                    else if (parts[0] == "POST" && contentLength is > 0 and <= 1024)
                    {
                        var chars = new char[contentLength];
                        var count = await reader.ReadBlockAsync(chars, 0, chars.Length);
                        var settings = JsonSerializer.Deserialize<WindowSettings>(new string(chars, 0, count), WindowSettingsStore.Json);
                        if (settings is null || !WindowSettingsStore.Save(settings))
                        {
                            await WriteResponse(stream, 400, "Bad Request", "application/json", "{}"u8.ToArray(), false);
                            return;
                        }
                        settingsBody = JsonSerializer.SerializeToUtf8Bytes(settings, WindowSettingsStore.Json);
                    }
                    else
                    {
                        await WriteResponse(stream, 405, "Method Not Allowed", "application/json", "{}"u8.ToArray(), false);
                        return;
                    }
                    await WriteResponse(stream, 200, "OK", "application/json", settingsBody, false);
                    return;
                }
                if (!isHead && !parts[0].Equals("GET", StringComparison.OrdinalIgnoreCase))
                {
                    await WriteResponse(stream, 405, "Method Not Allowed", "text/plain", Array.Empty<byte>(), false);
                    return;
                }

                var rawPath = parts[1].Split('?', 2)[0];
                var path = Uri.UnescapeDataString(rawPath).TrimStart('/');
                if (string.IsNullOrEmpty(path))
                    path = "index.html";
                if (path.Split('/').Any(segment => segment == ".."))
                {
                    await WriteResponse(stream, 400, "Bad Request", "text/plain", Array.Empty<byte>(), isHead);
                    return;
                }

                byte[] body;
                string contentType;
                using (var archiveStream = new MemoryStream(appArchive, false))
                using (var archive = new ZipArchive(archiveStream, ZipArchiveMode.Read))
                {
                    var entry = archive.GetEntry(path) ?? archive.GetEntry(path.Replace('/', (char)92));
                    if (entry is null || entry.FullName.EndsWith("/", StringComparison.Ordinal))
                    {
                        await WriteResponse(stream, 404, "Not Found", "text/plain", Encoding.UTF8.GetBytes("Not found"), isHead);
                        return;
                    }

                    using var content = new MemoryStream();
                    using (var entryStream = entry.Open())
                        await entryStream.CopyToAsync(content);
                    body = content.ToArray();
                    contentType = GetContentType(path);
                }

                await WriteResponse(stream, 200, "OK", contentType, body, isHead);
            }
            catch
            {
                // A disconnected browser request should not stop the local server.
            }
        }
    }

    private static async Task WriteResponse(
        NetworkStream stream,
        int status,
        string reason,
        string contentType,
        byte[] body,
        bool head)
    {
        var header = Encoding.ASCII.GetBytes(
            "HTTP/1.1 " + status + " " + reason + "\r\n" +
            "Content-Type: " + contentType + "\r\n" +
            "Content-Length: " + body.Length + "\r\n" +
            "Cache-Control: no-cache\r\n" +
            "X-Content-Type-Options: nosniff\r\n" +
            "Connection: close\r\n\r\n");
        await stream.WriteAsync(header, 0, header.Length);
        if (!head && body.Length > 0)
            await stream.WriteAsync(body, 0, body.Length);
    }

    private static string GetContentType(string path)
    {
        return Path.GetExtension(path).ToLowerInvariant() switch
        {
            ".html" => "text/html; charset=utf-8",
            ".js" or ".mjs" => "text/javascript; charset=utf-8",
            ".css" => "text/css; charset=utf-8",
            ".json" => "application/json; charset=utf-8",
            ".webmanifest" => "application/manifest+json; charset=utf-8",
            ".png" => "image/png",
            ".jpg" or ".jpeg" => "image/jpeg",
            ".ico" => "image/x-icon",
            ".svg" => "image/svg+xml",
            ".woff" => "font/woff",
            ".woff2" => "font/woff2",
            ".txt" => "text/plain; charset=utf-8",
            ".map" => "application/json; charset=utf-8",
            _ => "application/octet-stream",
        };
    }

    private static (int Width, int Height) LoadWindowSize()
    {
        var settings = WindowSettingsStore.Load();
        try
        {
            var path = GetWindowSizePath();
            if (settings.RememberSize && File.Exists(path))
            {
                var size = JsonSerializer.Deserialize<WindowSize>(File.ReadAllText(path));
                if (size is not null && WindowSettingsStore.ValidSize(size.Width, size.Height))
                    return (size.Width, size.Height);
            }
        }
        catch
        {
            // Use the default size if the saved setting cannot be read.
        }
        return (settings.Width, settings.Height);
    }

    private const uint SwpNoMove = 0x0002;
    private const uint SwpNoZOrder = 0x0004;
    private const uint SwpNoActivate = 0x0010;

    private static void ApplyWindowSize(IntPtr window, (int Width, int Height) size)
    {
        if (IsZoomed(window))
            ShowWindow(window, 9);
        var position = LoadWindowPosition(size);
        if (!SetWindowPos(window, IntPtr.Zero, position?.X ?? 0, position?.Y ?? 0, size.Width, size.Height,
            (position is null ? SwpNoMove : 0) | SwpNoZOrder | SwpNoActivate))
            throw new InvalidOperationException("Paint95+ could not restore its saved window size.");
    }

    private static Point? LoadWindowPosition((int Width, int Height) size)
    {
        try
        {
            var saved = JsonSerializer.Deserialize<WindowPosition>(File.ReadAllText(GetWindowPositionPath()));
            if (saved is null) return null;
            var screen = Screen.AllScreens.FirstOrDefault(item => item.DeviceName == saved.Monitor);
            if (screen is null)
            {
                var area = Screen.PrimaryScreen!.WorkingArea;
                return new Point(area.Left + Math.Max(0, (area.Width - size.Width) / 2),
                    area.Top + Math.Max(0, (area.Height - size.Height) / 2));
            }
            var bounds = screen.Bounds;
            var work = screen.WorkingArea;
            var x = bounds.Left + saved.OffsetX;
            var y = bounds.Top + saved.OffsetY;
            // Keep the title bar reachable if the monitor resolution changed.
            x = Math.Clamp(x, work.Left - Math.Max(0, size.Width - 80), work.Right - 80);
            y = Math.Clamp(y, work.Top, Math.Max(work.Top, work.Bottom - 32));
            return new Point(x, y);
        }
        catch { return null; }
    }

    private static void TrackWindowSize(IntPtr window)
    {
        (int Width, int Height) previous = (0, 0);
        WindowPosition? previousPosition = null;
        while (IsWindow(window))
        {
            if (!IsIconic(window) && !IsZoomed(window) && GetWindowRect(window, out var rect))
            {
                var width = rect.Right - rect.Left;
                var height = rect.Bottom - rect.Top;
                var screen = Screen.FromHandle(window).Bounds;
                var fullScreen = rect.Left <= screen.Left + 2 && rect.Top <= screen.Top + 2 &&
                    rect.Right >= screen.Right - 2 && rect.Bottom >= screen.Bottom - 2;
                if (!fullScreen)
                {
                    var monitor = Screen.FromHandle(window);
                    var position = new WindowPosition(monitor.DeviceName,
                        rect.Left - monitor.Bounds.Left, rect.Top - monitor.Bounds.Top);
                    if (position != previousPosition)
                    {
                        try
                        {
                            var path = GetWindowPositionPath();
                            Directory.CreateDirectory(Path.GetDirectoryName(path)!);
                            File.WriteAllText(path, JsonSerializer.Serialize(position));
                            previousPosition = position;
                        }
                        catch { /* Retry on the next poll. */ }
                    }
                }
                if (!fullScreen && WindowSettingsStore.ValidSize(width, height) && previous != (width, height))
                {
                    previous = (width, height);
                    try
                    {
                        if (WindowSettingsStore.Load().RememberSize)
                        {
                            var path = GetWindowSizePath();
                            Directory.CreateDirectory(Path.GetDirectoryName(path)!);
                            File.WriteAllText(path, JsonSerializer.Serialize(new WindowSize(width, height)));
                        }
                    }
                    catch
                    {
                        // The app still runs if its window size cannot be saved.
                    }
                }
            }
            Thread.Sleep(250);
        }
    }

    private static IntPtr WaitForNewPaintWindow(HashSet<IntPtr> previousWindows)
    {
        for (var attempt = 0; attempt < 80; attempt++)
        {
            var window = GetPaintWindows()
                .FirstOrDefault(candidate => !previousWindows.Contains(candidate.Handle));
            if (window.Handle != IntPtr.Zero)
                return window.Handle;
            Thread.Sleep(250);
        }
        return IntPtr.Zero;
    }

    private static List<(IntPtr Handle, string Title)> GetPaintWindows()
    {
        var windows = new List<(IntPtr Handle, string Title)>();
        EnumWindows((handle, _) =>
        {
            if (!IsWindowVisible(handle))
                return true;
            var title = new StringBuilder(512);
            GetWindowText(handle, title, title.Capacity);
            var className = new StringBuilder(256);
            GetClassName(handle, className, className.Capacity);
            if (className.ToString().StartsWith("Chrome_WidgetWin", StringComparison.Ordinal) &&
                title.ToString().Contains("Paint95+", StringComparison.OrdinalIgnoreCase))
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

    private static string GetWindowPositionPath() => Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "Paint95", "window-position.json");

    private sealed record WindowSize(int Width, int Height);
    private sealed record WindowPosition(string Monitor, int OffsetX, int OffsetY);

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

    [DllImport("user32.dll")]
    private static extern bool SetWindowPos(IntPtr handle, IntPtr insertAfter, int x, int y, int width, int height, uint flags);

    [DllImport("user32.dll")]
    private static extern bool ShowWindow(IntPtr handle, int command);

    [DllImport("user32.dll")]
    private static extern bool GetWindowRect(IntPtr handle, out Rect rect);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern int GetWindowText(IntPtr handle, StringBuilder text, int maxCount);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern int GetClassName(IntPtr handle, StringBuilder className, int maxCount);
}
