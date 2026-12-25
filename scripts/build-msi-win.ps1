#Requires -Version 5.1
$ErrorActionPreference = "Stop"

$RootDir = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$PluginId = "com.sonomadlp.resolve"
$Package = Get-Content (Join-Path $RootDir "package.json") -Raw | ConvertFrom-Json
$Version = [string]$Package.version
$StageDir = Join-Path $RootDir "dist\msi-stage\$PluginId"
$OutputMsi = Join-Path $RootDir "dist\SonomaDLP-$Version-Windows.msi"
$WxsPath = Join-Path $RootDir "installer\windows\SonomaDLP.wxs"
$GeneratedWxs = Join-Path $RootDir "dist\SonomaDLP.wxs"

function Copy-PluginItem([string]$Name) {
  $Source = Join-Path $RootDir $Name
  if (Test-Path $Source) {
    Copy-Item -Path $Source -Destination $StageDir -Recurse -Force
  }
}

if (-not (Get-Command wix -ErrorAction SilentlyContinue)) {
  throw "WiX Toolset v4/v5 is required. Install it with: dotnet tool install --global wix"
}

New-Item -ItemType Directory -Force -Path (Join-Path $RootDir "dist") | Out-Null
if (Test-Path $StageDir) {
  Remove-Item -Recurse -Force $StageDir
}
New-Item -ItemType Directory -Force -Path $StageDir | Out-Null

@(
  "manifest.xml",
  "package.json",
  "main.js",
  "preload.js",
  "index.html",
  "styles.css",
  "renderer.js",
  "README.md",
  "LICENSE",
  "lib",
  "assets",
  "bin",
  "install-win.ps1"
) | ForEach-Object { Copy-PluginItem $_ }

$Native = Join-Path $RootDir "WorkflowIntegration.node"
if (Test-Path $Native) {
  Copy-Item -Path $Native -Destination (Join-Path $StageDir "WorkflowIntegration.node") -Force
}

$Wxs = Get-Content $WxsPath -Raw
$Wxs = $Wxs -replace 'Version="1\.0\.0"', "Version=`"$Version`""
Set-Content -Path $GeneratedWxs -Value $Wxs -Encoding UTF8

& wix build $GeneratedWxs -d "SourceDir=$StageDir" -o $OutputMsi
if ($LASTEXITCODE -ne 0) {
  throw "WiX failed to build $OutputMsi"
}

Write-Host "Wrote $OutputMsi"
