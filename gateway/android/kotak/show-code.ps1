# Display a one-time enrollment code locally. Do not print or write the code to disk.
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
$envData=Get-Content -LiteralPath "$PSScriptRoot/../../.dev.vars.json" -Raw | ConvertFrom-Json
$result=Invoke-RestMethod -Method Post -Uri 'https://regulr-youpi-staging.sushabhanmajumder878.workers.dev/stage/enroll' -Headers @{'X-Stage-Key'=$envData.STATEMENT_KEY;'X-Enrollment-Mode'='manual'} -ContentType 'application/json' -Body '{}' -MaximumRedirection 0
if($result.code -notmatch '^[a-f0-9]{20}$'){throw 'Could not issue a pairing code'}
$form=New-Object Windows.Forms.Form
$form.Text='Regulr Kotak | Staging'
$form.ClientSize=New-Object Drawing.Size(610,185)
$form.StartPosition='CenterScreen'
$form.TopMost=$true
$label=New-Object Windows.Forms.Label
$label.Dock='Fill'
$label.TextAlign='MiddleCenter'
$label.Font=New-Object Drawing.Font('Consolas',17)
$label.Text="Tap Pair with Regulr staging on your phone.`n`n"+(($result.code -replace '(.{4})','$1 ').Trim())+"`n`nPrivate code expires in 5 minutes."
$form.Controls.Add($label)
$timer=New-Object Windows.Forms.Timer
$timer.Interval=300000
$timer.Add_Tick({$form.Close()})
$timer.Start()
[void]$form.ShowDialog()
$timer.Dispose()
$form.Dispose()
