# Avisa cuando Genshin pasa a primer plano o deja de estarlo. Solo mira el titulo de la ventana activa; nunca abre ni toca el juego.
param([int]$ParentId)
Add-Type @'
using System; using System.Text; using System.Runtime.InteropServices;
public static class W {
  public struct R { public int L, T, Rt, B; }
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out R r);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  public static string Title() { var s = new StringBuilder(64); GetWindowText(GetForegroundWindow(), s, 64); return s.ToString(); }
  public static string Rect() { R r; GetWindowRect(GetForegroundWindow(), out r); return r.L + "," + r.T + "," + (r.Rt - r.L) + "," + (r.B - r.T); }
}
'@
[void][W]::SetProcessDPIAware()
$last = ''
while (Get-Process -Id $ParentId -ErrorAction SilentlyContinue) {
  $now = if ([W]::Title() -eq 'Genshin Impact') { [W]::Rect() } else { '-' }
  if ($now -ne $last) { [Console]::Out.WriteLine($now); [Console]::Out.Flush(); $last = $now }
  Start-Sleep -Milliseconds 300
}
