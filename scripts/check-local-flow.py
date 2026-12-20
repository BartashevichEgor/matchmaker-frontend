"""Explicit local acceptance check. Creates two clearly named QA accounts, never changes user accounts.
Run with --backend path and --credentials path; the credentials file stays outside Git.
"""
import argparse
import json
import re
import secrets
import time
import urllib.error
import urllib.request
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument('--backend', type=Path, required=True)
parser.add_argument('--credentials', type=Path, required=True)
args = parser.parse_args()
base = 'http://127.0.0.1:8000/api/v1'
chat = 'http://127.0.0.1:3000/chat'

def request(method, url, data=None, token=None):
    headers = {'Content-Type': 'application/json'}
    if token:
        headers['Authorization'] = f'Bearer {token}'
    req = urllib.request.Request(url, data=json.dumps(data).encode() if data is not None else None, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=15) as response:
            raw = response.read()
            return json.loads(raw) if raw else None
    except urllib.error.HTTPError as exc:
        raise RuntimeError(f'{method} {url}: HTTP {exc.code}') from None

def account(label, mode):
    suffix = secrets.token_hex(4)
    username = f'qa_{label}_{suffix}'
    email = f'{username}@example.com'
    password = 'Qa1!' + secrets.token_urlsafe(18)
    request('POST', base + '/auth/register', dict(username=username, email=email, password=password, mode=mode))
    code = None
    for mail in (args.backend / 'core-api/.local/outbox').glob('*.txt'):
        text = mail.read_text(encoding='utf-8')
        if text.startswith(f'To: {email}\n'):
            code = re.search(r'(?:Код подтверждения|Code): (\d{6})', text).group(1)
            break
    assert code, 'Verification message was not written to the local outbox'
    request('POST', base + '/auth/verify-email', dict(email=email, code=code))
    token = request('POST', base + '/auth/login', dict(email=email, password=password))['access_token']
    profile = request('PATCH', base + '/profiles/me', dict(first_name='QA', last_name=label,
        bio='Проверка сохранения анкеты и взаимных мэтчей', role_id=1, visibility='published'), token)
    request('PUT', base + '/profiles/me/skills', {'skills': [{'skill_id': 1, 'level': 3}]}, token)
    return dict(email=email, password=password, token=token, user_id=profile['user_id'])

if args.credentials.exists():
    accounts = json.loads(args.credentials.read_text(encoding='utf-8'))
    for user in accounts.values():
        user['token'] = request('POST', base + '/auth/login', {k: user[k] for k in ('email', 'password')})['access_token']
else:
    accounts = dict(specialist=account('specialist', 'developer'), owner=account('team', 'project'))
    args.credentials.parent.mkdir(parents=True, exist_ok=True)
    args.credentials.write_text(json.dumps(accounts), encoding='utf-8')

specialist, owner = accounts['specialist'], accounts['owner']
projects = request('GET', base + '/projects?mine=true', token=owner['token'])
draft = dict(title='QA команда — проверка', description='Тестовый проект для проверки каталога, сохранения и чатов.',
    skills=[dict(skill_id=1, weight=3)], role_ids=[1], work_format='hybrid', commitment='part_time', visibility='draft')
project = request('PUT' if projects else 'POST', base + '/projects' + (f"/{projects[0]['id']}" if projects else ''), draft, owner['token'])
assert project['visibility'] == 'draft'
project = request('PUT', base + f"/projects/{project['id']}", dict(draft, visibility='published'), owner['token'])
project_id = project['id']
request('PATCH', base + f'/projects/{project_id}/status', {'status':'open'}, owner['token'])
assert request('GET', base + '/onboarding', token=specialist['token'])['next_setup'] == 'none'
assert request('GET', base + '/onboarding', token=owner['token'])['next_setup'] == 'none'
saved = request('GET', base + '/profiles/me', token=specialist['token'])
assert saved['role_id'] == 1 and saved['skills'][0]['skill_id'] == 1
request('GET', base + '/recommendations/projects', token=specialist['token'])
request('GET', base + f'/projects/{project_id}/recommendations/candidates', token=owner['token'])
request('PUT', base + f'/favorites/project/{project_id}', token=specialist['token'])
assert any(p['id'] == project_id for p in request('GET', base + '/favorites?kind=project', token=specialist['token']))
request('PUT', base + f'/projects/{project_id}/my-swipe', {'decision':'like'}, specialist['token'])
match = request('PUT', base + f"/projects/{project_id}/candidates/{specialist['user_id']}/swipe", {'decision':'like'}, owner['token'])['match']
assert match and match['candidate_id'] == specialist['user_id']
conversation = next(c for c in request('GET', chat + '/conversations', token=specialist['token']) if c['match_id'] == match['id'])
url = chat + f"/conversations/{conversation['id']}"
message = dict(client_message_id='qa-' + secrets.token_hex(8), body='Проверка: сообщение специалиста')
sent = request('POST', url + '/messages', message, specialist['token'])['message']
duplicate = request('POST', url + '/messages', message, specialist['token'])['message']
assert sent['id'] == duplicate['id']
reply = request('POST', url + '/messages', dict(client_message_id='qa-' + secrets.token_hex(8), body='Проверка: ответ команды'), owner['token'])['message']
history = request('GET', url + '/messages', token=specialist['token'])['messages']
assert any(m['id'] == sent['id'] for m in history) and any(m['id'] == reply['id'] for m in history)
assert sent['sender_user_id'] != reply['sender_user_id']
request('POST', url + '/read', token=specialist['token'])
accounts['specialist']['match_id'] = match['id']
args.credentials.write_text(json.dumps(accounts), encoding='utf-8')
print('PASS: registration, verification, login, profile restore, draft, publication, both catalog directions, favorite, mutual match, chat send/reply/history/read and idempotent retry.')
