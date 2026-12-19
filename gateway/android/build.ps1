$ErrorActionPreference = "Stop"
$tools = "$env:LOCALAPPDATA\Android\Sdk\build-tools\35.0.1"
$android = "$env:LOCALAPPDATA\Android\Sdk\platforms\android-35\android.jar"
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
$root = Resolve-Path "$PSScriptRoot\..\.."
$client = "$root\YouPI-PG\apps\android-observer-app\app\src\main\java\com\youpi\observer\ApiClient.java"
$out = Join-Path $env:TEMP ("regulr-pilot-"+[guid]::NewGuid())
New-Item -ItemType Directory "$out\classes" -Force | Out-Null
function Invoke-BuildStep($exe) {
  & $exe @args
  if ($LASTEXITCODE -ne 0) { throw "Build failed in $exe" }
}
Push-Location $out
try {
  Invoke-BuildStep "$env:JAVA_HOME\bin\javac.exe" -encoding UTF-8 -source 11 -target 11 -classpath $android -d classes "$PSScriptRoot\Pilot.java" $client
  Invoke-BuildStep "$env:JAVA_HOME\bin\jar.exe" cf pilot.jar -C classes .
  Invoke-BuildStep "$tools\d8.bat" --min-api 26 --lib $android --output . pilot.jar
  Invoke-BuildStep "$tools\aapt2.exe" link -I $android --manifest "$PSScriptRoot\AndroidManifest.xml" -o pilot.apk
  Invoke-BuildStep "$tools\aapt.exe" add pilot.apk classes.dex
  Invoke-BuildStep "$tools\zipalign.exe" 4 pilot.apk aligned.apk
  Invoke-BuildStep "$env:JAVA_HOME\bin\keytool.exe" -genkeypair -keystore pilot.jks -alias pilot -keyalg RSA -validity 30 -dname CN=RegulrPilot -storepass android -keypass android
  Invoke-BuildStep "$tools\apksigner.bat" sign --ks pilot.jks --ks-pass pass:android --out test.apk aligned.apk
  Invoke-BuildStep "$tools\apksigner.bat" verify test.apk
  Invoke-BuildStep "$tools\aapt.exe" dump permissions test.apk
  New-Item -ItemType Directory -Force "$PSScriptRoot\build" | Out-Null
  Copy-Item test.apk "$PSScriptRoot\build\pilot.apk" -ErrorAction Stop
} finally { Pop-Location }
