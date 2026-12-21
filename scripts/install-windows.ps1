# Windows PowerShell 5.1 or PowerShell 7. No administrator privileges required.
[CmdletBinding()]
param(
    [string]$InstallRoot = (Join-Path $env:LOCALAPPDATA 'Programs\ProjWall'),
    [string]$ShortcutDirectory = [Environment]::GetFolderPath('DesktopDirectory'),
    [switch]$NoLaunch
)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
if ($env:OS -ne 'Windows_NT' -or ($env:PROCESSOR_ARCHITECTURE -ne 'AMD64' -and $env:PROCESSOR_ARCHITEW6432 -ne 'AMD64')) {
    throw 'ProjWall portable requires Windows x64.'
}
if (-not (Test-Path -LiteralPath $ShortcutDirectory -PathType Container)) { throw 'Desktop folder unavailable.' }
$InstallRoot = [IO.Path]::GetFullPath($InstallRoot)
$base = 'https://github.com/Deliver0/ProjWall/releases'
$work = Join-Path $InstallRoot ('.install-' + [guid]::NewGuid().ToString('N'))
[void][IO.Directory]::CreateDirectory($work)
try {
    $sums = Join-Path $work 'SHA256SUMS.txt'
    Invoke-WebRequest -UseBasicParsing -Uri "$base/latest/download/SHA256SUMS.txt" -OutFile $sums
    $entries = @(Select-String -LiteralPath $sums -Pattern '^([a-fA-F0-9]{64})\s+\*?(ProjWall-(v\d+\.\d+\.\d+)-Windows-x64\.zip)\s*$')
    if ($entries.Count -ne 1) { throw 'Expected exactly one Windows x64 checksum.' }
    $fields = $entries[0].Matches[0].Groups
    $hash = $fields[1].Value
    $name = $fields[2].Value
    $version = $fields[3].Value
    $target = Join-Path $InstallRoot $version
    $zip = Join-Path $work $name
    Write-Host "Downloading ProjWall $version..."
    Invoke-WebRequest -UseBasicParsing -Uri "$base/download/$version/$name" -OutFile $zip
    if ((Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash -ne $hash) { throw 'SHA256 mismatch. Installation stopped.' }
    $unpack = Join-Path $work 'unpacked'
    Expand-Archive -LiteralPath $zip -DestinationPath $unpack
    $folders = @(Get-ChildItem -LiteralPath $unpack -Directory)
    if ($folders.Count -ne 1) { throw 'Unexpected package structure.' }
    $source = $folders[0].FullName
    foreach ($file in 'runtime\node.exe', 'launcher.mjs', 'shortcuts.mjs', 'web\index.html') {
        if (-not (Test-Path -LiteralPath (Join-Path $source $file) -PathType Leaf)) { throw "Missing $file" }
    }
    if (Test-Path -LiteralPath $target) {
        # Leave existing installations and user data alone. Only reuse matching files.
        foreach ($file in Get-ChildItem -LiteralPath $source -Recurse -File) {
            $existing = Join-Path $target $file.FullName.Substring($source.Length + 1)
            if ((Get-FileHash -LiteralPath $existing).Hash -ne (Get-FileHash -LiteralPath $file.FullName).Hash) {
                throw "Existing installation differs. No files replaced: $target"
            }
        }
    } else {
        [IO.Directory]::Move($source, $target)
    }
    $node = Join-Path $target 'runtime\node.exe'
    $launcher = Join-Path $target 'launcher.mjs'
    $shell = New-Object -ComObject WScript.Shell
    foreach ($label in 'ProjWall', 'ProjWall - Stop') {
        $path = Join-Path $ShortcutDirectory "$label.lnk"
        $link = $shell.CreateShortcut($path)
        if ((Test-Path -LiteralPath $path) -and $link.Description -ne 'ProjWall Windows installer') {
            throw "Existing shortcut left untouched: $path"
        }
        $link.Description = 'ProjWall Windows installer'
        $link.TargetPath = $node
        $link.WorkingDirectory = $target
        $link.Arguments = '"' + $launcher + '"'
        if ($label -eq 'ProjWall - Stop') { $link.Arguments += ' --stop' }
        $link.WindowStyle = 7
        $link.Save()
    }
    Write-Host "Verified and installed ProjWall $version in $target"
    if (-not $NoLaunch) {
        & $node $launcher
        if ($LASTEXITCODE -ne 0) { throw 'Launch failed. Stop any previous ProjWall instance and retry the desktop shortcut.' }
    }
} finally {
    Remove-Item -LiteralPath $work -Recurse -Force
}
