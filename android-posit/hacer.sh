set -e
cd /home/claude/posit; B=$(ls -d /home/claude/sdk/bt/*); J=$(ls -d /home/claude/sdk/platforms/*)/android.jar; O=${1:-/home/claude/posit/posit-de-rex.apk}; rm -rf sal; mkdir -p sal/{gen,cls,dex}
export JAVA_TOOL_OPTIONS=
$B/aapt2 compile --dir res -o sal/res.zip
$B/aapt2 link -o sal/base.apk -I $J --manifest ${2:-AndroidManifest.xml} --java sal/gen sal/res.zip
javac -nowarn -source 11 -target 11 -cp $J -d sal/cls $(find ${3:-src} sal/gen -name '*.java') 2>&1 | grep -v "warning\|^Note" || true
$B/d8 --release --lib $J --min-api 26 --output sal/dex $(find sal/cls -name '*.class')
(cd sal/dex && zip -q ../base.apk classes.dex); $B/zipalign -f 4 sal/base.apk sal/al.apk
[ -f /home/claude/posit-firma.jks ] || (openssl rand -hex 16 > /home/claude/posit-firma.txt; chmod 600 /home/claude/posit-firma.txt; keytool -genkeypair -keystore /home/claude/posit-firma.jks -alias posit -keyalg RSA -keysize 2048 -validity 10000 -storepass $(cat /home/claude/posit-firma.txt) -dname "CN=La Lista 9.0" 2>/dev/null)
$B/apksigner sign --ks /home/claude/posit-firma.jks --ks-pass file:/home/claude/posit-firma.txt --out $O sal/al.apk; $B/apksigner verify --print-certs $O | head -2; ls -la $O
