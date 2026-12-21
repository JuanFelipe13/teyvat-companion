# Lee texto de imagenes con el OCR incluido en Windows. Recibe una ruta por linea y responde un JSON por linea.
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object Text.UTF8Encoding $false
$in = New-Object IO.StreamReader ([Console]::OpenStandardInput()), (New-Object Text.UTF8Encoding $false)
Add-Type -AssemblyName System.Runtime.WindowsRuntime
[void][Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
[void][Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType = WindowsRuntime]
[void][Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics, ContentType = WindowsRuntime]
[void][Windows.Globalization.Language, Windows.Globalization, ContentType = WindowsRuntime]
$asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' } | Select-Object -First 1
function Wait-Op($op, $type) { $t = $asTask.MakeGenericMethod($type).Invoke($null, @($op)); $t.Wait(); $t.Result }

$engine = $null
$lang = [Windows.Media.Ocr.OcrEngine]::AvailableRecognizerLanguages | Where-Object { $_.LanguageTag -like 'es*' } | Select-Object -First 1
if ($lang) { $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage($lang) }
if (-not $engine) { $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages() }

while ($null -ne ($path = $in.ReadLine())) {
  try {
    if (-not $engine) { throw 'Windows no tiene instalado el lector de texto (OCR) en espanol.' }
    $file = Wait-Op ([Windows.Storage.StorageFile]::GetFileFromPathAsync($path)) ([Windows.Storage.StorageFile])
    $stream = Wait-Op ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
    try {
      $dec = Wait-Op ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
      $bmp = Wait-Op ($dec.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
      $res = Wait-Op ($engine.RecognizeAsync($bmp)) ([Windows.Media.Ocr.OcrResult])
    } finally { $stream.Dispose() }
    $lines = @(foreach ($l in $res.Lines) {
      $x = [double]::MaxValue; $y = $x; $r = 0; $b = 0
      foreach ($w in $l.Words) { $q = $w.BoundingRect; $x = [Math]::Min($x, $q.X); $y = [Math]::Min($y, $q.Y); $r = [Math]::Max($r, $q.X + $q.Width); $b = [Math]::Max($b, $q.Y + $q.Height) }
      @{ text = $l.Text; x = $x; y = $y; w = $r - $x; h = $b - $y }
    })
    $out = @{ lines = $lines }
  } catch { $out = @{ error = $_.Exception.GetBaseException().Message } }
  [Console]::Out.WriteLine((ConvertTo-Json $out -Depth 4 -Compress)); [Console]::Out.Flush()
}
