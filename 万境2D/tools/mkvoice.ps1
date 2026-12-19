param([string]$Text, [string]$Out, [string]$Voice = 'Microsoft Zira Desktop')
# Arrival narration: speak one line with the built-in English voice (Microsoft Zira) into a WAV file. Offline, free.
# Usage: powershell -File tools\mkvoice.ps1 -Text "Welcome to Korea" -Out assets\voice\welcome_KR.wav
# The ship-broadcast effect (echo, PA filter) is added at play time in js/flight.js (broadcast); the file itself is a clean voice.
Add-Type -AssemblyName System.Speech
$s = New-Object System.Speech.Synthesis.SpeechSynthesizer
$s.SelectVoice($Voice)
$s.Rate = -2
$fmt = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(44100, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
$full = [System.IO.Path]::GetFullPath($Out)
New-Item -ItemType Directory -Force (Split-Path $full) | Out-Null
$s.SetOutputToWaveFile($full, $fmt)
$s.Speak($Text)
$s.SetOutputToNull()
$s.Dispose()
Write-Output ("ok " + $full + " " + (Get-Item $full).Length)
