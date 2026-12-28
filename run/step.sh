cd run/out; rm -f ic-*
get(){ r=$(curl -sS -L -m 60 -A 'TamilNaduDataWatch/1.0 (public-interest records explorer)' -o "$1" -w '%{http_code}\t%{size_download}\t%{content_type}\t%{url_effective}' "$2" 2>err); printf '%s\t%s\t%s\n' "$1" "$r" "$(tr '\n' ' ' <err)" >> result.tsv; }
B=https://indiacode.gov.in
get ic-robots $B/robots.txt; sleep 2
get ic-config $B/assets/config.json; sleep 2
get ic-root $B/; sleep 2
get ic-main "$B/$(grep -o 'main\.[a-z0-9]*\.js' ic-root | head -1)"; sleep 2
get ic-api $B/server/api; sleep 2
get ic-search "$B/server/api/discover/search/objects?query=tamil%20nadu&dsoType=item&size=5"; sleep 2
grep -oiE '.{0,200}(/server/api|rest:\{|"rest"|copyright|terms of use|terms-and|policy|baseUrl|\.gov\.in|\.nic\.in).{0,200}' ic-main | head -120 > ic-main-hits; ls -l ic-main > ic-main-size; rm -f ic-main err
