using System;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Threading;
using System.Windows.Forms;

namespace PulsoLiveLauncher
{
    internal static class Program
    {
        private const string ServerUrl = "http://127.0.0.1:3000";
        private const string HealthUrl = "http://127.0.0.1:3000/api/system/status";

        [STAThread]
        private static void Main()
        {
            string appDir = AppDomain.CurrentDomain.BaseDirectory;
            Process serverProcess = null;
            bool startedServerHere = false;

            try
            {
                if (!IsServerReady())
                {
                    serverProcess = StartPrivateServer(appDir);
                    startedServerHere = serverProcess != null;

                    if (!WaitForServer(18000))
                    {
                        StopProcessTree(serverProcess);
                        MessageBox.Show(
                            "No se pudo iniciar el servidor local de PulsoLive en http://127.0.0.1:3000.\n" +
                            "Verifica que Node.js esté instalado y que el puerto 3000 esté libre.",
                            "Pulso live",
                            MessageBoxButtons.OK,
                            MessageBoxIcon.Error
                        );
                        return;
                    }
                }

                string browserPath = FindChromiumBrowser();
                if (!string.IsNullOrEmpty(browserPath))
                {
                    string profileDir = Path.Combine(
                        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                        "PulsoLive",
                        "ChromeAppProfile"
                    );
                    Directory.CreateDirectory(profileDir);

                    var browserStart = new ProcessStartInfo
                    {
                        FileName = browserPath,
                        Arguments = string.Format(
                            "--app={0} --window-size=1360,840 --user-data-dir=\"{1}\" --no-first-run --disable-features=TranslateUI",
                            ServerUrl,
                            profileDir
                        ),
                        UseShellExecute = false
                    };

                    using (Process browserProc = Process.Start(browserStart))
                    {
                        if (browserProc != null)
                        {
                            browserProc.WaitForExit();
                        }
                    }

                    // Close the private server when the standalone window closes (zero lingering background services)
                    if (startedServerHere)
                    {
                        StopProcessTree(serverProcess);
                    }
                }
                else
                {
                    // Fallback to system default browser
                    Process.Start(new ProcessStartInfo
                    {
                        FileName = ServerUrl,
                        UseShellExecute = true
                    });
                }
            }
            catch (Exception ex)
            {
                if (startedServerHere)
                {
                    StopProcessTree(serverProcess);
                }
                MessageBox.Show(
                    "Error al iniciar Pulso live:\n" + ex.Message,
                    "Pulso live",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
            }
        }

        private static Process StartPrivateServer(string appDir)
        {
            string tsxCli = Path.Combine(appDir, "node_modules", "tsx", "dist", "cli.mjs");
            string serverFile = Path.Combine(appDir, "server.ts");

            if (!File.Exists(serverFile))
            {
                throw new FileNotFoundException("No se encontró server.ts en la carpeta de instalación.", serverFile);
            }

            string nodeExe = FindNodeExecutable();
            string args = File.Exists(tsxCli)
                ? string.Format("\"{0}\" \"{1}\"", tsxCli, serverFile)
                : string.Format("\"{0}\"", serverFile);

            var psi = new ProcessStartInfo
            {
                FileName = nodeExe,
                Arguments = args,
                WorkingDirectory = appDir,
                CreateNoWindow = true,
                WindowStyle = ProcessWindowStyle.Hidden,
                UseShellExecute = false
            };

            psi.EnvironmentVariables["NODE_ENV"] = "production";
            psi.EnvironmentVariables["PULSOLIVE_PRIVATE"] = "1";
            psi.EnvironmentVariables["PORT"] = "3000";

            return Process.Start(psi);
        }

        private static string FindNodeExecutable()
        {
            string[] candidates =
            {
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "nodejs", "node.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), "nodejs", "node.exe")
            };
            foreach (string path in candidates)
            {
                if (File.Exists(path)) return path;
            }
            return "node";
        }

        private static string FindChromiumBrowser()
        {
            string pf = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
            string pf86 = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86);
            string local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);

            string[] candidates =
            {
                Path.Combine(pf, "Google", "Chrome", "Application", "chrome.exe"),
                Path.Combine(pf86, "Google", "Chrome", "Application", "chrome.exe"),
                Path.Combine(local, "Google", "Chrome", "Application", "chrome.exe"),
                Path.Combine(pf86, "Microsoft", "Edge", "Application", "msedge.exe"),
                Path.Combine(pf, "Microsoft", "Edge", "Application", "msedge.exe")
            };

            foreach (string path in candidates)
            {
                if (File.Exists(path)) return path;
            }
            return null;
        }

        private static bool WaitForServer(int timeoutMs)
        {
            var sw = Stopwatch.StartNew();
            while (sw.ElapsedMilliseconds < timeoutMs)
            {
                if (IsServerReady()) return true;
                Thread.Sleep(250);
            }
            return false;
        }

        private static bool IsServerReady()
        {
            try
            {
                var req = (HttpWebRequest)WebRequest.Create(HealthUrl);
                req.Method = "GET";
                req.Timeout = 800;
                using (var resp = (HttpWebResponse)req.GetResponse())
                {
                    return resp.StatusCode == HttpStatusCode.OK;
                }
            }
            catch
            {
                return false;
            }
        }

        private static void StopProcessTree(Process proc)
        {
            if (proc == null) return;
            try
            {
                if (!proc.HasExited)
                {
                    proc.Kill();
                }
            }
            catch
            {
                // Ignore cleanup error
            }
            finally
            {
                try { proc.Dispose(); } catch { }
            }
        }
    }
}
