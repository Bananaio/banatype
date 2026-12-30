<#
  Builds BanaType into .\dist using only what ships with Windows, plus the
  WebView2 SDK (downloaded once from nuget.org and checked against a pinned hash).

    .\build.ps1         build
    .\build.ps1 -Run    build, then start the app
    .\build.ps1 -Zip    build, then pack dist into BanaType.zip for sharing
#>
param([switch]$Run, [switch]$Zip)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

$version = '1.0.4443.33'
$sha256  = 'A570CB0767DB31C525040C4F889AA32CEDBD71FF92D5FC2E0E98B85F9530D44B'
$sdk  = "$PSScriptRoot\packages\webview2-$version"
$dist = "$PSScriptRoot\dist"
$csc  = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"

if (-not (Test-Path "$sdk\lib\net462")) {
    Write-Host "Downloading WebView2 SDK $version (9.9 MB)..."
    New-Item -ItemType Directory -Force "$PSScriptRoot\packages" | Out-Null
    [Net.ServicePointManager]::SecurityProtocol = 'Tls12'
    Invoke-WebRequest "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$version/microsoft.web.webview2.$version.nupkg" -OutFile "$sdk.zip" -UseBasicParsing
    if ((Get-FileHash "$sdk.zip" -Algorithm SHA256).Hash -ne $sha256) {
        Remove-Item "$sdk.zip"
        throw 'The WebView2 SDK download does not match its expected hash.'
    }
    Expand-Archive "$sdk.zip" $sdk -Force
}

# Clear old output but never touch dist\data, where your progress lives.
New-Item -ItemType Directory -Force $dist | Out-Null
if (Test-Path "$dist\ui") { Remove-Item "$dist\ui" -Recurse -Force }

Copy-Item "$sdk\lib\net462\Microsoft.Web.WebView2.Core.dll", "$sdk\lib\net462\Microsoft.Web.WebView2.WinForms.dll", "$sdk\runtimes\win-x64\native\WebView2Loader.dll" $dist
Copy-Item "$sdk\LICENSE.txt" "$dist\WebView2-LICENSE.txt"
Copy-Item "$PSScriptRoot\LICENSE" "$dist\LICENSE.txt"
Copy-Item "$PSScriptRoot\src\ui" "$dist\ui" -Recurse
Copy-Item "$PSScriptRoot\src\host\app.config" "$dist\BanaType.exe.config"

& $csc /nologo /target:winexe /platform:x64 /optimize+ /warn:4 `
    "/out:$dist\BanaType.exe" `
    "/win32icon:$PSScriptRoot\src\host\banatype.ico" `
    "/resource:$PSScriptRoot\src\host\banatype.ico,banatype.ico" `
    "/win32manifest:$PSScriptRoot\src\host\app.manifest" `
    /reference:System.Web.Extensions.dll `
    "/reference:$dist\Microsoft.Web.WebView2.Core.dll" `
    "/reference:$dist\Microsoft.Web.WebView2.WinForms.dll" `
    "$PSScriptRoot\src\host\Program.cs"
if ($LASTEXITCODE -ne 0) { throw 'Compilation failed.' }

$files = Get-ChildItem $dist -Recurse -File | Where-Object { $_.FullName -notlike "$dist\data\*" }
$mb = [math]::Round(($files | Measure-Object Length -Sum).Sum / 1MB, 2)
Write-Host "Built $dist\BanaType.exe ($mb MB in total)"

if ($Zip) {
    $items = Get-ChildItem $dist | Where-Object { $_.Name -ne 'data' }
    Compress-Archive $items.FullName "$PSScriptRoot\BanaType.zip" -Force
    Write-Host "Packed $PSScriptRoot\BanaType.zip"
}
if ($Run) { Start-Process "$dist\BanaType.exe" }
