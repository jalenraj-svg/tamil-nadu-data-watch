import subprocess
def run(c):
    print('$',c); print(subprocess.run(c,shell=True,capture_output=True,text=True,timeout=90).stdout[-2500:])
run('dig NS in. +short | head -3')
run('P=$(dig NS in. +short | head -1); dig NS tndatawatch.in @$P +norecurse +noall +authority +answer')
run('dig NS tndatawatch.in +short @8.8.8.8; dig NS tndatawatch.in +short @1.1.1.1')
