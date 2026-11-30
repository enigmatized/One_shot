"""Read-only verification that this site did not change the source project."""
import argparse, hashlib, json, subprocess
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument('--project', required=True, type=Path)
args = parser.parse_args()
project = args.project.resolve()
root = Path(__file__).resolve().parents[1]
before = json.loads((root/'source/original-checksums.json').read_text())
after = {str(p.relative_to(project)): hashlib.sha256(p.read_bytes()).hexdigest()
         for p in (project/'presentation').rglob('*') if p.is_file()}
assert before == after, 'Original presentation contents changed since copy time.'
status = subprocess.check_output(['git','status','--porcelain=v1'],cwd=project,text=True)
assert status == (root/'source/original-git-status.txt').read_text(), 'Original Git status changed since copy time.'
print(f'Original presentation unchanged: {len(before)} file hashes match; original Git status matches.')
