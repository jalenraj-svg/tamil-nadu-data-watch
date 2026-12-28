mkdir -p run/out; cd run/out
get(){ r=$(curl -sS -L -m 60 -A 'TamilNaduDataWatch/1.0 (public-interest records explorer)' -o "$1" -w '%{http_code}\t%{size_download}\t%{content_type}\t%{url_effective}' "$2" 2>err); printf '%s\t%s\t%s\n' "$1" "$r" "$(tr '\n' ' ' <err)" >> result.tsv; }
B=https://www.indiacode.nic.in
(
get ic-robots $B/robots.txt; sleep 2
get ic-config $B/assets/config.json; sleep 2
get ic-disclaimer "$B/indiacode/disclaimer.jsp?abv=null"; sleep 2
get ic-api $B/server/api; sleep 2
get ic-top "$B/server/api/core/communities/search/top?size=100"; sleep 2
get ic-search "$B/server/api/discover/search/objects?query=tamil%20nadu&dsoType=item&size=5"; sleep 2
curl -sS -m 60 -A 'TamilNaduDataWatch/1.0 (public-interest records explorer)' "$B/" | grep -o 'main\.[a-z0-9]*\.js' | head -1 > ic-mainname
get ic-main "$B/$(cat ic-mainname)"
grep -oE '.{0,150}(/server|rest:\{|copyright|disclaimer|terms).{0,150}' ic-main | head -60 > ic-main-hits; rm -f ic-main
) &
( for p in $(seq 1 25); do get prs-$p.html "https://prsindia.org/acts/states?state=Tamil+Nadu&page=$p&per-page=50"; grep -q "data-page=\"$p\"" prs-$p.html || break; sleep 10; done ) &
wait; rm -f err
