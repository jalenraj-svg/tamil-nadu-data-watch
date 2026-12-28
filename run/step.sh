sudo apt-get install -y -q poppler-utils >/dev/null 2>&1
cd run/out; rm -f ic-*; : > sample.txt; : > sample.tsv
while IFS= read -r u; do r=$(curl -sS -L -m 60 --max-filesize 20000000 -A 'TamilNaduDataWatch/1.0 (public-interest records explorer)' -o /tmp/x.pdf -w '%{http_code} %{size_download}' "https://prsindia.org${u// /%20}" 2>&1); echo "$r $u" >> sample.tsv; { echo "=== $u"; pdftotext -l 2 -layout /tmp/x.pdf - 2>&1 | tr -s ' \n' | head -c 900; echo; } >> sample.txt; rm -f /tmp/x.pdf; sleep 10; done < ../sample-urls
