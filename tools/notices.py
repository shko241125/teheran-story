"""Prepare the runtime notices using installed packages and Cargo.lock."""
import pathlib,json,subprocess
root=pathlib.Path(__file__).resolve().parents[1]
metadata=json.loads(subprocess.check_output(['cargo','metadata','--format-version','1','--offline','--filter-platform','wasm32-unknown-unknown','--manifest-path',str(root/'sim/Cargo.toml')]))
parts=['테헤란로 블랙아웃   /   Third-party software notices\n']
for name,f in [('three','LICENSE'),('meshoptimizer','LICENSE.md')]:
 d=root/'node_modules'/name
 parts.append(name+'   '+json.loads((d/'package.json').read_text())['version']+'\n'+(d/f).read_text())
parts.append('Rust WebAssembly component dependencies\n')
texts={}
for lib in sorted(metadata['packages'],key=lambda p:p['name']):
 n=lib['name'];lic=lib['license']
 if n=='teheran':continue
 parts.append(n+' '+lib['version']+'    '+lic+'    '+(lib['repository'] or 'https://crates.io/crates/'+n))
 base=pathlib.Path(lib['manifest_path']).parent
 for p in sorted(base.iterdir()):
  if not p.name.lower().startswith(('licen','notice','copying','copyright')) or not p.is_file():continue
  blob=p.read_text().strip()
  texts.setdefault(blob,[]).append(n)
apache=next(t for t in texts if 'Apache License' in t and 'TERMS AND CONDITIONS' in t)
texts[apache]=list(dict.fromkeys(texts[apache]+['parry3d','rapier3d','profiling','profiling-procmacros','rstar']))
for t,projects in texts.items():
 parts.extend(['\n'+'─'*52+'\n'+', '.join(projects)+'\n',t])
out=root/'public'/'THIRD-PARTY-NOTICES.txt'
out.write_text('\n'.join(parts)+'\n')
print(out.name,out.stat().st_size)
