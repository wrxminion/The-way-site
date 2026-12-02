# Sets up the scheduled task "TheWay Food CPI" on a home computer: every day at 6:20 AM, and again at 10:20 AM, it runs
# food_cpi_auto.py, which copies the CPI calendar export over SSH (read-only) and republishes the Food tracker's food.js.
# Run once in PowerShell (no admin needed):  powershell -ExecutionPolicy Bypass -File install-food-cpi-task.ps1
# The computer needs the "pythia" SSH host in its ssh config (key login, no password prompt) and a git login that can push.
# It stores no password or key.
# Log: D:\theway\food-cpi\files\food_cpi_auto.log
$ErrorActionPreference = 'Stop'
$root = 'D:\theway\food-cpi'
New-Item -ItemType Directory -Force -Path "$root\files" | Out-Null
$script = Join-Path $PSScriptRoot 'food_cpi_auto.py'
Copy-Item $script "$root\food_cpi_auto.py" -Force   # the job updates its own repo copy, so it runs from a fixed place
$py = (Get-Command python -ErrorAction SilentlyContinue).Source
if (-not $py) { $py = (Get-Command py -ErrorAction Stop).Source }
$argline = "-I `"$root\food_cpi_auto.py`" --repo `"$root\repo`" --files `"$root\files`" --push"
$action = New-ScheduledTaskAction -Execute $py -Argument $argline -WorkingDirectory $root
$triggers = @((New-ScheduledTaskTrigger -Daily -At 6:20am), (New-ScheduledTaskTrigger -Daily -At 10:20am))
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Hours 1) -MultipleInstances IgnoreNew
Register-ScheduledTask -TaskName 'TheWay Food CPI' -Action $action -Trigger $triggers -Settings $settings -Description 'Michi Institute: CPI calendars to the Food tracker (tools/money-trail/food_cpi_auto.py)' -Force | Out-Null
Write-Host 'Scheduled task "TheWay Food CPI" is set: every day at 6:20 AM and 10:20 AM.'
Write-Host 'To run it now: Start-ScheduledTask -TaskName "TheWay Food CPI"'
