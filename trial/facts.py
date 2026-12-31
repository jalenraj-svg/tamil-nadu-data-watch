import subprocess
subprocess.run('sudo apt-get install -y -qq dnsutils whois >/dev/null 2>&1', shell=True)
def run(c): print('$',c); print(subprocess.run(c,shell=True,capture_output=True,text=True).stdout)
D='tndatawatch.in'
run(f'dig +short NS {D}; echo DS:; dig +short DS {D}')
ns=subprocess.run(f'dig +short NS {D}',shell=True,capture_output=True,text=True).stdout.split()
at='@'+ns[0] if ns else ''
for n in ['','www','mail','smtp','pop','imap','webmail','ftp','cpanel','autodiscover','autoconfig','_dmarc','default._domainkey','google._domainkey','mx','whm','webdisk','_autodiscover._tcp','_caldav._tcp','_carddav._tcp']:
    h=(n+'.' if n else '')+D
    for t in ['A','AAAA','CNAME','MX','TXT','SRV','CAA']:
        out=subprocess.run(f'dig +noall +answer {at} {h} {t}',shell=True,capture_output=True,text=True).stdout.strip()
        if out: print(out)
