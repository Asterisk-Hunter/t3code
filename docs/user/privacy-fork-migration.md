# Safely try the privacy build on Windows

This repository is source code, not a replacement executable. The current T3 Code executable is not changed by building this branch. Keep it installed until the privacy build has been tested; do not run two builds against the same profile at once.

## Back up existing data first

Close T3 Code, then back up both data stores. The server's threads and settings are under `T3CODE_HOME` (normally `%USERPROFILE%\.t3`). Electron's local UI data is stored separately in `%APPDATA%\t3code-v2` for a packaged build. If you have set `T3CODE_HOME` or `APPDATA` to custom paths, back up those actual paths instead.

Example PowerShell backup:

```powershell
$ErrorActionPreference = 'Stop'
$t3Home = if ([string]::IsNullOrWhiteSpace($env:T3CODE_HOME)) {
  Join-Path $env:USERPROFILE '.t3'
} else {
  $env:T3CODE_HOME
}
$electronData = Join-Path $env:APPDATA 't3code-v2'
$backupRoot = Join-Path $env:USERPROFILE ("t3code-backup-" + (Get-Date -Format 'yyyyMMdd-HHmmss'))
New-Item -ItemType Directory -Path $backupRoot | Out-Null
if (Test-Path -LiteralPath $t3Home) {
  Copy-Item -LiteralPath $t3Home -Destination (Join-Path $backupRoot 't3-home') -Recurse
}
if (Test-Path -LiteralPath $electronData) {
  Copy-Item -LiteralPath $electronData -Destination (Join-Path $backupRoot 'electron-user-data') -Recurse
}
Write-Output "Backups created under $backupRoot"
```

Keep this backup unchanged. For the first launch, use copies of both backups under separate test paths and set `T3CODE_HOME` and `APPDATA` to those test paths in the same PowerShell window; this lets you confirm that existing threads/settings load without changing the original profile. Close the app before copying profile databases.

## Build and test

Use the Windows prerequisites and desktop artifact steps in [Development](../operations/00_development.md). Build the `privacy-first` branch into a separate output directory and keep the original installer/EXE. In a test PowerShell session, set `T3CODE_HOME` and `APPDATA` to the copied test profile and set `T3CODE_DISABLE_AUTO_UPDATE=true` before launching the new executable.

The source branch is not a signed, released Windows installer. Do not treat it as ready until the focused tests pass and you have confirmed the build opens the copied threads and settings. This privacy build never activates T3 Connect or its relay, even if your profile has a saved link; it preserves those saved settings rather than deleting them. Prompt-share links use the local `t3code:` scheme instead of sending prompt text and repository names to `app.t3.codes`. The built-in Antigravity provider is removed because it relied on a fabricated `SSH_CONNECTION`; use an explicitly configured official ACP provider only if you accept sending prompts to Google.

**This is not an offline build.** Prompts, selected files, and tool results are sent to the AI provider you choose (for example Anthropic, OpenAI, or Google). Agent subprocesses may also make network requests, and this fork cannot prevent arbitrary user-approved tools from contacting external hosts. Do not use hosted T3 pages or open `app.t3.codes` prompt links if you require that prompt content never reaches T3 infrastructure. Local logs and local thread data remain on disk.

## Keep receiving upstream features

This build does not auto-update, so an upstream release cannot silently replace the privacy changes. After preserving your local changes, fetch `upstream/main`, review the incoming diff, merge it into `privacy-first`, resolve conflicts without removing the privacy gates, then rerun the tests and rebuild. Do not blindly copy a new official EXE over this build. The [T3 Code repository](https://github.com/pingdotgg/t3code) is the upstream source; this fork's `upstream` remote points there.

With `T3CODE_DISABLE_AUTO_UPDATE=true`, desktop startup and periodic update checks are disabled, but users can still explicitly check and install updates from a configured feed. Only configure a feed you control and trust; this checkout has no fork remote or release feed configured, so keep installing reviewed fork builds manually for now. Mobile OTA checks are disabled unless `T3CODE_MOBILE_UPDATES_ENABLED=1` is set at build time; enabling them contacts the EAS project configured in `apps/mobile/app.config.ts`, which is currently T3's project.

The M3 Code project is another telemetry-removal fork, but its GitHub page currently reports 1,478 commits behind T3 `main`, and its only published release asset is an Android APK. It therefore is not the best Windows base if you want to keep current upstream features. Recheck its branch comparison and releases before reconsidering it.
