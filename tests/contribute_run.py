"""The unattended reader for contributors: one AI answer for each order, none when nothing waits, and the private code never reaches the AI."""
import contextlib, io, json, os, sys, tempfile, time
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'public', 'contribute'))
import run, tndw
os.chdir(tempfile.mkdtemp())
tndw.shutil.which = lambda x: x
os.environ.update(TNDW_CODE='secret-for-the-test', ANTHROPIC_API_KEY='billed', OPENAI_API_KEY='billed', GEMINI_API_KEY='billed')
assert not {'TNDW_CODE', 'ANTHROPIC_API_KEY', 'OPENAI_API_KEY', 'GEMINI_API_KEY'} & set(run.clean_env())
order = lambda n: {'task': f'facts:{n}', 'id': str(n), 'ref': f'G.O. {n}', 'dept': 'Finance', 'title': 'Bus stand', 'date': '2026-10-05', 'source': f'https://x.tn.gov.in/{n}.pdf'}
waiting, sent, done, verdicts, asked = [order(1), order(2), order(3)], [], [], [], []
def api(method, path, body=None):
    if path.startswith('work'): out = waiting[:5]; del waiting[:5]; return {'tasks': out}
    if path == 'facts': sent.append(body); return verdicts.pop(0) if verdicts else {'accepted': True, 'kept': {'numbers': 2, 'tables': 0, 'points': 3}}
    if path == 'done': done.append(body); return {'ok': True}
tndw.api, tndw.fetch, tndw.pages_of = api, lambda url: b'', lambda body: (1, [{'page': 1, 'method': 'text', 'text': 'A new bus stand for Rs.25 crore. ' * 20}])
answers = []
def ask(ai, exe, model, text): asked.append(text); a = answers.pop(0); return a if isinstance(a, str) else (_ for _ in ()).throw(a)
run.ask = ask; good = 'Here: {"title":["a","b"]}'
def one():
    with contextlib.redirect_stdout(io.StringIO()): return run.one('claude', 'claude', '')
# Accepted at once: one answer, and the next order is ready.
answers[:] = [good]; assert one() == 0 and len(asked) == 1 and sent[0]['id'] == '1' and sent[0]['plan'] == {'title': ['a', 'b']} and run.order_now()['id'] == '2'
# Refused once: the reasons go back once, in a new conversation.
verdicts[:] = [{'accepted': False, 'problems': ['the quote is not in the text']}]; answers[:] = [good, good]; assert one() == 0 and len(asked) == 3 and 'the quote is not in the text' in asked[2] and 'refused' not in asked[1] and run.order_now()['id'] == '3'
# The allowance is used up: nothing is lost, the same order is open afterwards.
answers[:] = [run.Refused('limit')]
try: one(); assert False
except run.Refused: assert run.order_now()['id'] == '3'
# Answers that are no JSON: three tries, then the order is closed with a note.
answers[:] = ['no', 'still no', '[]']; assert one() == 0 and done[-1]['task'] == 'facts:3' and run.order_now() is None
# Nothing waits: no AI is called.
n = len(asked); assert one() == 360 and len(asked) == n and run.used_today() == n
# An open order is kept through a long pause and given up after three days.
tndw.save(run.CURRENT, order(9)); os.utime(run.CURRENT, (time.time() - 9 * 3600,) * 2); assert run.order_now()['id'] == '9'
os.utime(run.CURRENT, (time.time() - 4 * 86400,) * 2); assert run.order_now() is None
# Two AIs: while the first has no allowance left, the second goes on with the same order, and the first is not asked again at once.
waiting[:] = [order(4), order(5), order(6)]; pool = [{'ai': x, 'exe': x, 'until': 0, 'missed': 0} for x in ('agy', 'codex')]; before = len(sent)
def turn():
    with contextlib.redirect_stdout(io.StringIO()): return run.turn(pool, '')
answers[:] = [run.Refused('weekly limit'), good]; assert turn() == 0 and len(sent) == before + 1 and sent[-1]['id'] == '4' and sent[-1]['model'] == 'Codex'
n = len(asked); answers[:] = [good]; assert turn() == 0 and len(asked) == n + 1 and pool[0]['missed'] == 1
answers[:] = [run.Refused('limit')]; assert 29 < turn() <= 30 and run.order_now()['id'] == '6'
# What Google's command line writes: the last result counts, an error or an empty answer is no answer.
line = lambda d: json.dumps(d) + '\n'
assert run.google_answer(line({'event': 'init'}) + line({'event': 'result', 'result': {'status': 'SUCCESS', 'response': good}}), 0, '') == good and run.google_answer(line({'status': 'SUCCESS', 'response': good}), 0, '') == good
for out, code in ((line({'status': 'ERROR', 'error': 'quota', 'response': ''}), 1), ('', 0), (line({'status': 'SUCCESS', 'response': ''}), 0)):
    try: run.google_answer(out, code, 'x'); assert False
    except run.Refused: pass
print('Unattended reader checks passed')
