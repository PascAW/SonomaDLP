#Requires -Version 5.1
$ErrorActionPreference = "Stop"

$PluginId = "com.sonomadlp.resolve"
$PluginName = "SonomaDLP"
$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$TargetRoot = Join-Path $env:ProgramData "Blackmagic Design\DaVinci Resolve\Support\Workflow Integration Plugins"
$Dest = Join-Path $TargetRoot $PluginId

New-Item -ItemType Directory -Force -Path $TargetRoot | Out-Null
if (Test-Path $Dest) {
  Remove-Item -Recurse -Force $Dest
}
New-Item -ItemType Directory -Force -Path $Dest | Out-Null

$Items = @(
  "manifest.xml",
  "package.json",
  "main.js",
  "preload.js",
  "index.html",
  "styles.css",
  "renderer.js",
  "README.md",
  "lib",
  "assets",
  "bin"
)

foreach ($Item in $Items) {
  $Source = Join-Path $RootDir $Item
  if (Test-Path $Source) {
    Copy-Item -Path $Source -Destination $Dest -Recurse -Force
  }
}

$NativeCandidates = @(
  (Join-Path $RootDir "WorkflowIntegration.node"),
  (Join-Path $env:ProgramData "Blackmagic Design\DaVinci Resolve\Support\Developer\Workflow Integrations\Examples\SamplePlugin\WorkflowIntegration.node"),
  (Join-Path $env:ProgramData "Blackmagic Design\DaVinci Resolve\Support\Developer\Workflow Integrations\Examples\SamplePromisePlugin\WorkflowIntegration.node")
)

$CopiedNative = $false
foreach ($Candidate in $NativeCandidates) {
  if (Test-Path $Candidate) {
    Copy-Item -Path $Candidate -Destination (Join-Path $Dest "WorkflowIntegration.node") -Force
    Write-Host "Copied WorkflowIntegration.node from $Candidate"
    $CopiedNative = $true
    break
  }
}

if (-not $CopiedNative) {
  Write-Warning "WorkflowIntegration.node was not found."
  Write-Host "Copy it from your Resolve Studio install:"
  Write-Host "  $env:ProgramData\Blackmagic Design\DaVinci Resolve\Support\Developer\Workflow Integrations\Examples\SamplePlugin\WorkflowIntegration.node"
  Write-Host "into:"
  Write-Host "  $Dest\WorkflowIntegration.node"
}

$WinBin = Join-Path $Dest "bin\win"
if (Test-Path $WinBin) {
  Get-ChildItem -Path $WinBin -File | ForEach-Object {
    try { Unblock-File -Path $_.FullName } catch { }
  }
}

$PackageJson = Join-Path $Dest "package.json"
if (Test-Path $PackageJson) {
  $Package = Get-Content $PackageJson -Raw | ConvertFrom-Json
  if ($Package.dependencies) {
    if (Get-Command npm -ErrorAction SilentlyContinue) {
      Push-Location $Dest
      try {
        npm install --omit=dev
      } finally {
        Pop-Location
      }
    } else {
      Write-Warning "npm was not found. Install Node.js if this plugin later gains runtime dependencies."
    }
  }
}

Write-Host "Installed $PluginName ($PluginId) to:"
Write-Host "  $Dest"
Write-Host "Restart DaVinci Resolve Studio, then open Workspace > Workflow Integrations > SonomaDLP."
