param(
  [string]$OutputDir = (Join-Path $PSScriptRoot '..\assets\jex-audio')
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
[void][Windows.Media.SpeechSynthesis.SpeechSynthesizer, Windows.Media.SpeechSynthesis, ContentType=WindowsRuntime]
[void][Windows.Media.SpeechSynthesis.SpeechSynthesisStream, Windows.Media.SpeechSynthesis, ContentType=WindowsRuntime]
[void][Windows.Storage.Streams.IBuffer, Windows.Storage.Streams, ContentType=WindowsRuntime]
[void][Windows.Storage.Streams.InputStreamOptions, Windows.Storage.Streams, ContentType=WindowsRuntime]

$voice = [Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices |
  Where-Object { $_.Language -eq 'vi-VN' } | Select-Object -First 1
if (-not $voice) { throw 'Chua cai giong noi Windows tieng Viet (vi-VN).' }

$asTaskMethod = [System.WindowsRuntimeSystemExtensions].GetMethods() |
  Where-Object { $_.Name -eq 'AsTask' -and $_.IsGenericMethodDefinition -and
    $_.GetGenericArguments().Count -eq 1 -and $_.GetParameters().Count -eq 1 } |
  Select-Object -First 1
if (-not $asTaskMethod) { throw 'Khong tim thay WinRT AsTask.' }
$asTaskProgressMethod = [System.WindowsRuntimeSystemExtensions].GetMethods() |
  Where-Object { $_.Name -eq 'AsTask' -and $_.IsGenericMethodDefinition -and
    $_.GetGenericArguments().Count -eq 2 -and $_.GetParameters().Count -eq 1 } |
  Select-Object -First 1
if (-not $asTaskProgressMethod) { throw 'Khong tim thay WinRT progress AsTask.' }

# Ten tro ly la Jack; viet "Giac" (co dau) de giong doc tieng Viet phat am dung.
$phrases = [ordered]@{
  ready = 'Dạ, Giắc đang nghe bạn nói.'
  unknown = 'Giắc chưa hiểu lệnh. Bạn hãy nói rõ tên thiết bị.'
  'choose-door' = 'Bạn muốn điều khiển cửa chính hay cửa sổ?'
  denied = 'Tài khoản này không có quyền điều khiển thiết bị.'
  offline = 'Không kết nối được thiết bị. Hãy kiểm tra nguồn điện và mạng.'
  sent = 'Đã gửi lệnh. Hãy xem trạng thái thiết bị để xác nhận.'
  'house-home' = 'Đã chuyển nhà sang chế độ ở nhà.'
  'house-away' = 'Đã chuyển nhà sang chế độ đi vắng.'
  'house-sleep' = 'Đã chuyển nhà sang chế độ đang ngủ.'
  'window-open' = 'Đã gửi lệnh mở cửa sổ.'
  'window-close' = 'Đã gửi lệnh đóng cửa sổ.'
  'door-unlock' = 'Đã gửi lệnh mở khóa cửa chính.'
  'door-lock' = 'Đã gửi lệnh khóa cửa chính.'
  'lights-on' = 'Đã gửi lệnh bật đèn.'
  'lights-off' = 'Đã gửi lệnh tắt đèn.'
  'fan-on' = 'Đã gửi lệnh bật quạt.'
  'fan-off' = 'Đã gửi lệnh tắt quạt.'
  'fan-auto' = 'Đã chuyển quạt sang chế độ tự động.'
}

New-Item -ItemType Directory -Force -Path $OutputDir | Out-Null
foreach ($key in $phrases.Keys) {
  $synth = [Windows.Media.SpeechSynthesis.SpeechSynthesizer]::new()
  try {
    $synth.Voice = $voice
    $operation = $synth.SynthesizeTextToStreamAsync($phrases[$key])
    $task = $asTaskMethod.MakeGenericMethod([Windows.Media.SpeechSynthesis.SpeechSynthesisStream]).Invoke($null, @($operation))
    $stream = $task.GetAwaiter().GetResult()
    try {
      $bytes = [byte[]]::new([int]$stream.Size)
      $buffer = [System.Runtime.InteropServices.WindowsRuntime.WindowsRuntimeBufferExtensions]::AsBuffer($bytes)
      $readOperation = $stream.ReadAsync($buffer, [uint32]$stream.Size, [Windows.Storage.Streams.InputStreamOptions]::None)
      $readTask = $asTaskProgressMethod.MakeGenericMethod([Windows.Storage.Streams.IBuffer], [uint32]).Invoke($null, @($readOperation))
      [void]$readTask.GetAwaiter().GetResult()
      [System.IO.File]::WriteAllBytes((Join-Path $OutputDir "$key.wav"), $bytes)
    } finally { $stream.Dispose() }
  } finally { $synth.Dispose() }
}
Write-Output "Generated $($phrases.Count) WAV files with $($voice.DisplayName)."
