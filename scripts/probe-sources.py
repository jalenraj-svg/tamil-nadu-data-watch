import subprocess, sys, re, importlib.util, json
spec = importlib.util.spec_from_file_location('r', 'scripts/district-releases.py'); r = importlib.util.module_from_spec(spec); spec.loader.exec_module(r)
r.SITES = {'Thoothukudi': 'thoothukudi'}
r.main('/tmp/rel')
pat = re.compile(r'gh[pousr]_[A-Za-z0-9]{30,}|sk-(?:ant-|proj-)?[A-Za-z0-9_-]{30,}|AKIA[0-9A-Z]{16}|(?:api[_-]?token|secret|password)["\']?\s*[:=]\s*["\'][A-Za-z0-9_\-]{24,}["\']', re.I)
s = open('/tmp/rel/thoothukudi.json').read()
for m in pat.finditer(s): print('MATCH|', s[max(0, m.start() - 60):m.end()])
