"""Validate project notes, enforce staged journal evidence, and back up local memory."""
import argparse
import hashlib
import json
import re
import subprocess
import sys
import zipfile
import urllib.request
from datetime import datetime
from pathlib import Path
from urllib.parse import unquote, urlparse

ROOT = Path(__file__).resolve().parents[1]
VAULT = ROOT / 'knowledge'
SHARED_USER = Path('C:/Users/1') if sys.platform == 'win32' else Path('/mnt/c/Users/1')


def git(*args):
    return subprocess.check_output(['git', '-C', str(ROOT), *args])


def validate(staged=False):
    notes = list(VAULT.rglob('*.md'))
    errors = []
    for note in notes:
        content = note.read_text(encoding='utf-8-sig')
        for target in re.findall(r'\[\[([^\]|#]+)(?:[^\]]*)\]\]', content):
            if target == 'ссылки':
                continue
            if not (VAULT / (target + '.md')).is_file() and not any(p.stem == target for p in notes):
                errors.append(f'{note.name}: missing note {target}')
        for target in re.findall(r'\]\((file:///[^)]+)\)', content):
            path = unquote(urlparse(target).path)
            if sys.platform == 'win32' and re.match(r'^/[A-Za-z]:/', path):
                path = path[1:]
            elif sys.platform != 'win32' and re.match(r'^/[A-Za-z]:/', path):
                path = '/mnt/' + path[1].lower() + path[3:]
            if not Path(path).is_file():
                errors.append(f'{note.name}: missing file {target}')
    for path in (VAULT / '.obsidian').glob('*.json'):
        try:
            json.loads(path.read_text(encoding='utf-8-sig'))
        except (ValueError, OSError) as exc:
            errors.append(f'{path.name}: {exc}')
    if not (ROOT / 'AGENTS.md').is_file():
        errors.append('AGENTS.md is missing')
    if staged:
        paths = git('diff', '--cached', '--name-only', '-z').decode('utf-8').split('\0')
        significant = [p for p in paths if p.startswith(('src/', 'scripts/', 'docs/vision/', '.githooks/')) or p in ('package.json', 'package-lock.json', 'vite.config.js') or p.startswith('VISION')]
        journals = [p for p in paths if re.fullmatch(r'knowledge/journal/\d{4}-\d{2}-\d{2}\.md', p)]
        if significant and not journals:
            errors.append('Significant staged changes need a staged knowledge/journal/YYYY-MM-DD.md update.')
        if significant and journals:
            evidence = '\n'.join(git('diff', '--cached', '--unified=0', '--', p).decode('utf-8') for p in journals)
            added = '\n'.join(line[1:] for line in evidence.splitlines() if line.startswith('+') and not line.startswith('+++'))
            if not re.search(r'проверк|проверен|проверено|не запуск|validation|tested', added, re.I):
                errors.append('Journal additions must state validation performed or explicitly not run.')
    if errors:
        raise RuntimeError('\n'.join(errors))
    print(f'OK: {len(notes)} notes; links and settings valid' + ('; staged journal check passed' if staged else ''))


def backup(destination=None):
    validate()
    dest = Path(destination) if destination else SHARED_USER / '4sn-knowledge-backups'
    if dest.resolve().is_relative_to(ROOT):
        raise RuntimeError('Backups must be outside the repository.')
    dest.mkdir(parents=True, exist_ok=True)
    archive = dest / ('4sn-memory-' + datetime.now().strftime('%Y%m%d-%H%M%S-%f') + '.zip')
    sources = [(ROOT / name, 'project/' + name) for name in ('AGENTS.md', 'README.md', '.gitignore', '.gitattributes', 'scripts/knowledge-maintenance.py', '.githooks/pre-commit')]
    for path in [ROOT / 'VISION.md', ROOT / 'scripts/archive/patch-benchmark-equipment-scene-v2-1.py', *sorted((ROOT / 'docs/vision').rglob('*'))]:
        if path.is_file():
            sources.append((path, 'project/' + path.relative_to(ROOT).as_posix()))
    for path in VAULT.rglob('*'):
        rel = path.relative_to(VAULT)
        if path.is_file() and not any(part in ('.trash', 'cache') for part in rel.parts) and path.name not in ('workspace.json', 'workspaces.json'):
            sources.append((path, 'project/knowledge/' + rel.as_posix()))
    skills = SHARED_USER / '.codex' / 'skills'
    for folder in sorted(skills.glob('4sn-*')):
        for path in folder.rglob('*'):
            if path.is_file():
                sources.append((path, 'skills/' + path.relative_to(skills).as_posix()))
    manifest = {}
    with zipfile.ZipFile(archive, 'x', zipfile.ZIP_DEFLATED) as z:
        for path, name in sources:
            data = path.read_bytes()
            z.writestr(name, data)
            manifest[name] = hashlib.sha256(data).hexdigest()
        z.writestr('manifest.json', json.dumps(manifest, ensure_ascii=False, indent=2))
    with zipfile.ZipFile(archive) as z:
        for name, digest in manifest.items():
            if hashlib.sha256(z.read(name)).hexdigest() != digest:
                raise RuntimeError(f'Archive verification failed: {name}')
    print(f'BACKUP_OK: {archive}; verified {len(manifest)} files')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('action', choices=['check', 'backup', 'search'])
    parser.add_argument('--staged', action='store_true')
    parser.add_argument('--destination')
    parser.add_argument('--query')
    args = parser.parse_args()
    try:
        if args.action == 'search':
            if not args.query or not args.query.strip():
                raise ValueError('search requires --query')
            if sys.platform == 'win32':
                raw = subprocess.check_output(['wsl.exe', '-d', '4snGateway', '--', 'cat', '/home/openclaw/.openclaw/openclaw.json'])
            else:
                raw = (Path.home() / '.openclaw/openclaw.json').read_bytes()
            config = json.loads(raw)
            token = config['gateway']['auth']['token']
            port = int(config['gateway'].get('port', 18789))
            body = json.dumps({'tool': 'memory_search', 'args': {'query': args.query, 'maxResults': 5}, 'agentId': 'main'}, ensure_ascii=False).encode('utf-8')
            request = urllib.request.Request(f'http://127.0.0.1:{port}/tools/invoke', data=body, headers={'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json'})
            opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
            with opener.open(request, timeout=120) as response:
                result = json.load(response)
            if not result.get('ok'):
                raise RuntimeError('Gateway memory search failed')
            payload = result.get('result', {})
            if payload.get('isError') or payload.get('details', {}).get('disabled'):
                raise RuntimeError('Memory search is unavailable; inspect the Gateway memory provider.')
            if payload.get('details', {}).get('partial') or payload.get('details', {}).get('mode') == 'keyword-only':
                raise RuntimeError('Semantic search returned a partial/keyword-only result; retry after background indexing.')
            # ASCII JSON keeps Cyrillic intact through Windows shell pipelines.
            print(json.dumps(payload, ensure_ascii=True, indent=2))
        elif args.action == 'backup':
            backup(args.destination)
        else:
            validate(args.staged)
    except (OSError, ValueError, RuntimeError, subprocess.CalledProcessError) as exc:
        print(f'KNOWLEDGE_CHECK_FAILED: {exc}', file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
