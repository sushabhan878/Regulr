param([switch]$Production)
$ErrorActionPreference='Stop'
$tools="$env:LOCALAPPDATA\Android\Sdk\build-tools\35.0.1"
$android="$env:LOCALAPPDATA\Android\Sdk\platforms\android-35\android.jar"
$env:JAVA_HOME="C:\Program Files\Android\Android Studio\jbr"
$keyDir="$env:LOCALAPPDATA\RegulrKotak"
New-Item -ItemType Directory -Path $keyDir -Force | Out-Null
$keystore="$keyDir\observer.p12"
$passfile="$keyDir\observer.dpapi"
$suffix=(Get-Content -Raw -LiteralPath "$PSScriptRoot\..\..\.dev.vars.kotak.json" | ConvertFrom-Json).KOTAK_ACCOUNT_SUFFIX
if ($suffix -notmatch '^[0-9]{4}$') {throw 'Missing account suffix'}
function Invoke-AndroidTool($exe) {
  & $exe @args
  if ($LASTEXITCODE -ne 0) {throw "Build failed in $exe"}
}
$out=Join-Path $env:TEMP ("kotak-"+[guid]::NewGuid())
New-Item -ItemType Directory "$out\classes" | Out-Null
Push-Location $out
try {
  Invoke-AndroidTool "$env:JAVA_HOME\bin\javac.exe" -d tests "$PSScriptRoot\Kotak.java" "$PSScriptRoot\TestKotak.java"
  Invoke-AndroidTool "$env:JAVA_HOME\bin\java.exe" -ea -cp tests studio.regulr.kotak.TestKotak
  $live=if ($Production) {'true'} else {'false'}
  $manifest=Get-Content "$PSScriptRoot\AndroidManifest.xml" -Raw
  $apk=if ($Production) {'regulr-live.apk'} else {'observer.apk'}
  if ($Production) {
    $manifest=$manifest.Replace('package="studio.regulr.kotak"', 'package="studio.regulr.kotak.live"').Replace('android:name=".', 'android:name="studio.regulr.kotak.').Replace('label="Regulr Kotak"', 'label="Regulr Live"')
  }
  Set-Content AndroidManifest.xml $manifest
  'package studio.regulr.kotak; final class Config {static final boolean LIVE='+$live+'; static final String SUFFIX="'+$suffix+'";}' | Set-Content Config.java -Encoding ascii
  Invoke-AndroidTool "$env:JAVA_HOME\bin\javac.exe" -encoding UTF-8 -source 11 -target 11 -classpath $android -d classes Config.java "$PSScriptRoot\Kotak.java" "$PSScriptRoot\Cloud.java" "$PSScriptRoot\Observer.java" "$PSScriptRoot\CreditReceiver.java" "$PSScriptRoot\Sync.java"
  Invoke-AndroidTool "$env:JAVA_HOME\bin\jar.exe" cf observer.jar -C classes .
  Invoke-AndroidTool "$tools\d8.bat" --min-api 26 --lib $android --output . observer.jar
  Invoke-AndroidTool "$tools\aapt2.exe" link -I $android --manifest AndroidManifest.xml -o app.apk
  Invoke-AndroidTool "$tools\aapt.exe" add app.apk classes.dex
  Invoke-AndroidTool "$tools\zipalign.exe" 4 app.apk aligned.apk
  if (!(Test-Path $passfile) -and !(Test-Path $keystore)) {
    $secure=ConvertTo-SecureString ([Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))) -AsPlainText -Force
    $secure | ConvertFrom-SecureString | Set-Content $passfile
  }
  $env:REGULR_LOCAL_SIGN=([pscredential]::new('local',(Get-Content $passfile | ConvertTo-SecureString))).GetNetworkCredential().Password
  if (!(Test-Path $keystore)) {
    Invoke-AndroidTool "$env:JAVA_HOME\bin\keytool.exe" -genkeypair -keystore $keystore -alias observer -keyalg RSA -validity 10000 -dname CN=RegulrKotak '-storepass:env' REGULR_LOCAL_SIGN
  }
  Invoke-AndroidTool "$tools\apksigner.bat" sign --ks $keystore --ks-pass env:REGULR_LOCAL_SIGN --out observer.apk aligned.apk
  Invoke-AndroidTool "$tools\apksigner.bat" verify observer.apk
  Invoke-AndroidTool "$tools\aapt.exe" dump permissions observer.apk
  New-Item -ItemType Directory -Force "$PSScriptRoot\build" | Out-Null
  Copy-Item observer.apk "$PSScriptRoot\build\$apk"
} finally {Remove-Item Env:REGULR_LOCAL_SIGN -ErrorAction SilentlyContinue; Pop-Location}
