# Sets up the scheduled task "TheWay Contact Fit" on a home computer: every day at 5:35 AM it runs fit_auto.py, which
# reads the official House and Senate roll calls and the congress-legislators committee files, rebuilds fit.js for the
# Contact your Senator and Contact your Representative tools, and publishes it.
# Run once in PowerShell (no admin needed):  powershell -ExecutionPolicy Bypass -File install-fit-task.ps1
# Needs PyYAML once:  python -m pip install --user pyyaml
# It stores no password or key. The job uses the git login already on this computer to push.
# Log: D:\theway\fit-auto\files\fit_auto.log
$ErrorActionPreference = 'Stop'
$root = 'D:\theway\fit-auto'
New-Item -ItemType Directory -Force -Path "$root\files" | Out-Null
$script = Join-Path $PSScriptRoot 'fit_auto.py'
Copy-Item $script "$root\fit_auto.py" -Force   # the job updates its own repo copy, so it runs from a fixed place
$py = (Get-Command python -ErrorAction SilentlyContinue).Source
if (-not $py) { $py = (Get-Command py -ErrorAction Stop).Source }
$argline = "-I `"$root\fit_auto.py`" --repo `"$root\repo`" --files `"$root\files`" --push"
$action = New-ScheduledTaskAction -Execute $py -Argument $argline -WorkingDirectory $root
$trigger = New-ScheduledTaskTrigger -Daily -At 5:35am
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Hours 2) -MultipleInstances IgnoreNew
Register-ScheduledTask -TaskName 'TheWay Contact Fit' -Action $action -Trigger $trigger -Settings $settings -Description 'Michi Institute: roll calls and committees to the contact tools (tools/contact-senator/fit_auto.py)' -Force | Out-Null
Write-Host 'Scheduled task "TheWay Contact Fit" is set: every day at 5:35 AM.'
Write-Host 'To run it now: Start-ScheduledTask -TaskName "TheWay Contact Fit"'
