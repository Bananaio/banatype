// BanaType host: a thin native window around the HTML interface in ./ui.
// Deliberately written in C# 5 so the compiler that ships with Windows can build it.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("BanaType")]
[assembly: AssemblyProduct("BanaType")]
[assembly: AssemblyDescription("Learn ten-finger typing")]
[assembly: AssemblyVersion("0.1.0.0")]
[assembly: AssemblyFileVersion("0.1.0.0")]

namespace BanaType
{
    static class Program
    {
        [STAThread]
        static void Main(string[] args)
        {
            bool dev = Array.IndexOf(args, "--dev") >= 0;
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);

            if (!Storage.CanWrite())
            {
                MessageBox.Show("BanaType keeps your progress in its own folder, but it can't write there:\n\n" +
                    Storage.AppFolder + "\n\nMove the whole BanaType folder somewhere you can save files, " +
                    "such as Documents or a USB stick, and start it again.",
                    "BanaType", MessageBoxButtons.OK, MessageBoxIcon.Warning);
                return;
            }

            // One instance per data folder, so two windows never overwrite each other's progress.
            string mutexName = "BanaType-" + Storage.Folder.ToLowerInvariant().GetHashCode().ToString("x8");
            bool first;
            using (new Mutex(true, mutexName, out first))
            {
                if (!first)
                {
                    MessageBox.Show("BanaType is already open.", "BanaType");
                    return;
                }
                Application.Run(new MainWindow(dev));
            }
        }
    }

    /// <summary>Plain JSON files in a "data" folder next to the exe. Nothing is stored anywhere else.</summary>
    static class Storage
    {
        static readonly Regex SafeName = new Regex("^[a-z]{1,32}$");
        public static readonly string AppFolder = AppDomain.CurrentDomain.BaseDirectory;
        public static readonly string Folder = Path.Combine(AppFolder, "data");
        public static readonly string BrowserFolder = Path.Combine(Folder, "webview");

        /// <summary>Creates the folder and tries a real write, the only check that covers every reason it could fail.</summary>
        public static bool CanWrite()
        {
            try
            {
                Directory.CreateDirectory(Folder);
                string probe = Path.Combine(Folder, "write-test.tmp");
                File.WriteAllText(probe, "");
                File.Delete(probe);
                return true;
            }
            catch (UnauthorizedAccessException) { return false; }
            catch (IOException) { return false; }
        }

        static string PathFor(string name)
        {
            if (name == null || !SafeName.IsMatch(name)) throw new ArgumentException("Bad file name");
            return Path.Combine(Folder, name + ".json");
        }

        public static Dictionary<string, string> LoadAll()
        {
            var files = new Dictionary<string, string>();
            foreach (string path in Directory.GetFiles(Folder, "*.json"))
            {
                string name = Path.GetFileNameWithoutExtension(path);
                if (SafeName.IsMatch(name)) files[name] = File.ReadAllText(path, Encoding.UTF8);
            }
            return files;
        }

        public static void Save(string name, string json)
        {
            string path = PathFor(name);
            string temp = path + ".tmp";
            File.WriteAllText(temp, json, new UTF8Encoding(false));
            // Swap in one step: a crash mid-write can't leave a half-written file behind.
            if (File.Exists(path)) File.Replace(temp, path, null);
            else File.Move(temp, path);
        }

        /// <summary>Keeps an unreadable file for the user to inspect instead of overwriting it.</summary>
        public static void SetAside(string name)
        {
            string path = PathFor(name);
            if (File.Exists(path))
                File.Move(path, path + ".broken-" + DateTime.Now.ToString("yyyyMMdd-HHmmss"));
        }
    }

    sealed class MainWindow : Form
    {
        // ".example" is reserved and never resolves, so this can't collide with a real site.
        const string Origin = "https://banatype.example/";
        readonly WebView2 view = new WebView2();
        readonly JavaScriptSerializer json = new JavaScriptSerializer { MaxJsonLength = int.MaxValue };
        readonly bool dev;
        FormBorderStyle normalBorder;
        FormWindowState normalState;
        bool fullscreen;

        public MainWindow(bool dev)
        {
            this.dev = dev;
            Text = "BanaType";
            Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            AutoScaleMode = AutoScaleMode.Dpi;
            StartPosition = FormStartPosition.CenterScreen;
            BackColor = Color.FromArgb(0x16, 0x1D, 0x17);
            float scale = DeviceDpi / 96f;
            Rectangle area = Screen.PrimaryScreen.WorkingArea;
            MinimumSize = new Size(Math.Min((int)(820 * scale), area.Width), Math.Min((int)(620 * scale), area.Height));
            Size = new Size(Math.Min((int)(1180 * scale), area.Width), Math.Min((int)(820 * scale), area.Height));
            view.Dock = DockStyle.Fill;
            view.DefaultBackgroundColor = BackColor;
            Controls.Add(view);
            Load += OnLoad;
        }

        async void OnLoad(object sender, EventArgs e)
        {
            try
            {
                var options = new CoreWebView2EnvironmentOptions();
                options.IsCustomCrashReportingEnabled = true; // crash dumps stay on this PC
                var env = await CoreWebView2Environment.CreateAsync(null, Storage.BrowserFolder, options);
                await view.EnsureCoreWebView2Async(env);
                CoreWebView2 web = view.CoreWebView2;

                CoreWebView2Settings s = web.Settings;
                s.AreDevToolsEnabled = dev;
                s.AreDefaultContextMenusEnabled = dev;
                s.AreBrowserAcceleratorKeysEnabled = dev; // F5, Ctrl+P and friends would interrupt a lesson
                s.IsStatusBarEnabled = false;
                s.IsZoomControlEnabled = false;
                s.IsReputationCheckingRequired = false;
                s.IsGeneralAutofillEnabled = false;
                s.IsPasswordAutosaveEnabled = false;

                web.SetVirtualHostNameToFolderMapping("banatype.example",
                    Path.Combine(Storage.AppFolder, "ui"), CoreWebView2HostResourceAccessKind.Deny);
                web.NavigationStarting += delegate(object o, CoreWebView2NavigationStartingEventArgs a)
                {
                    bool ours = a.Uri.StartsWith(Origin, StringComparison.OrdinalIgnoreCase)
                        || a.Uri.StartsWith("blob:" + Origin, StringComparison.OrdinalIgnoreCase); // "Export" downloads
                    if (!ours) a.Cancel = true;
                };
                web.NewWindowRequested += delegate(object o, CoreWebView2NewWindowRequestedEventArgs a)
                {
                    a.Handled = true;
                };
                web.WebMessageReceived += OnMessage;
                web.Navigate(Origin + "index.html");
                view.Focus();
            }
            catch (WebView2RuntimeNotFoundException)
            {
                Fail("BanaType needs the Microsoft Edge WebView2 Runtime, which is missing on this PC.\n\n" +
                     "Get it from https://developer.microsoft.com/microsoft-edge/webview2/ and start BanaType again.");
            }
            catch (Exception ex)
            {
                Fail("BanaType couldn't start.\n\n" + ex.Message);
            }
        }

        void Fail(string message)
        {
            MessageBox.Show(this, message, "BanaType", MessageBoxButtons.OK, MessageBoxIcon.Error);
            Close();
        }

        void OnMessage(object sender, CoreWebView2WebMessageReceivedEventArgs e)
        {
            if (!e.Source.StartsWith(Origin, StringComparison.OrdinalIgnoreCase)) return;
            var msg = json.Deserialize<Dictionary<string, object>>(e.WebMessageAsJson);
            object id;
            msg.TryGetValue("id", out id);
            var reply = new Dictionary<string, object> { { "id", id } };
            try
            {
                switch (msg["type"] as string)
                {
                    case "load": reply["result"] = Storage.LoadAll(); break;
                    case "save": Storage.Save(msg["name"] as string, (string)msg["json"]); break;
                    case "setAside": Storage.SetAside(msg["name"] as string); break;
                    case "openData": Process.Start("explorer.exe", "\"" + Storage.Folder + "\""); break;
                    case "folder": reply["result"] = Storage.Folder; break;
                    case "fullscreen": ToggleFullscreen(); break;
                    case "titlebar": PaintTitleBar(msg["color"] as string, (bool)msg["dark"]); break;
                }
            }
            catch (Exception ex)
            {
                reply["error"] = ex.Message;
            }
            view.CoreWebView2.PostWebMessageAsJson(json.Serialize(reply));
        }

        void ToggleFullscreen()
        {
            if (!fullscreen)
            {
                normalBorder = FormBorderStyle;
                normalState = WindowState;
                WindowState = FormWindowState.Normal; // otherwise a maximized window keeps the taskbar gap
                FormBorderStyle = FormBorderStyle.None;
                WindowState = FormWindowState.Maximized;
            }
            else
            {
                FormBorderStyle = normalBorder;
                WindowState = normalState;
            }
            fullscreen = !fullscreen;
        }

        [DllImport("dwmapi.dll")]
        static extern int DwmSetWindowAttribute(IntPtr window, int attribute, ref int value, int size);

        void PaintTitleBar(string hex, bool dark)
        {
            Color c = ColorTranslator.FromHtml(hex);
            int useDark = dark ? 1 : 0;
            int caption = c.R | (c.G << 8) | (c.B << 16);
            // Both calls are ignored by Windows versions that don't know the attribute.
            DwmSetWindowAttribute(Handle, 20, ref useDark, 4);
            DwmSetWindowAttribute(Handle, 35, ref caption, 4);
        }
    }
}
