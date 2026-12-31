
"""Build on a Mac with Apple Command Line Tools. No third-party code or network."""
from pathlib import Path
import argparse
import os
import platform
import plistlib
import shutil
import subprocess
import sys
import tempfile

here=Path(__file__).resolve().parent
project=here.parent
parser=argparse.ArgumentParser()
parser.add_argument('destination', nargs='?', type=Path, default=project / 'Branchlight.app')
parser.add_argument('--universal', action='store_true', help='Compile both arm64 and x86_64')
parser.add_argument('--verify', action='store_true', help='Run local smoke test offscreen')
args=parser.parse_args()
assert platform.system()=='Darwin'
dest=args.destination.resolve()
if dest.suffix!='.app':
    raise ValueError('Expected an .app bundle')
if dest.exists():
    info=dest/'Contents'/'Info.plist'
    if not info.is_file() or plistlib.loads(info.read_bytes()).get('CFBundleIdentifier')!='dev.branchlight.local':
        raise FileExistsError('Destination contains another app. Choose a new output path.')
dest.parent.mkdir(parents=True,exist_ok=True)
with tempfile.TemporaryDirectory(prefix='branchlight-build-', dir=dest.parent) as temp:
    tmp=Path(temp)
    app=tmp / 'Branchlight.app'
    contents=app / 'Contents'
    resources=contents / 'Resources'
    exe=contents / 'MacOS' / 'Branchlight'
    resources.mkdir(parents=True)
    exe.parent.mkdir()
    iconset=tmp / 'Branchlight.iconset'
    iconset.mkdir()
    cache=os.environ.get('CLANG_MODULE_CACHE_PATH',str(tmp/'modules'))
    def run(*cmd):
        subprocess.run(list(map(str,cmd)),check=True)
    run(sys.executable,project/'build.py',resources/'Branchlight.html')
    shutil.copyfile(here/'bridge.js',resources/'bridge.js')
    run('xcrun','swiftc','-module-cache-path',cache,here/'Icon.swift','-o',tmp/'icon')
    run(tmp/'icon',iconset)
    run('iconutil','--convert','icns',iconset,'--output',resources/'Branchlight.icns')
    arches=['arm64','x86_64'] if args.universal else [platform.machine()]
    for arch in arches:
        run('xcrun','swiftc','-O','-target',arch+'-apple-macos14.0','-swift-version','5','-parse-as-library',
            '-module-cache-path',cache,here/'Branchlight.swift',here/'ReviewPDF.swift','-o',tmp/arch)
    run('lipo','-create',*(tmp/a for a in arches),'-output',exe)
    plist=dict(CFBundleName='Branchlight',CFBundleDisplayName='Branchlight',
               CFBundleIdentifier='dev.branchlight.local',CFBundleIconFile='Branchlight.icns',
               CFBundleExecutable='Branchlight',CFBundlePackageType='APPL',
               CFBundleVersion='3',CFBundleShortVersionString='1.2.0',CFBundleInfoDictionaryVersion='6.0',
               CFBundleDevelopmentRegion='zh_CN',CFBundleLocalizations=['zh-Hans','en'],
               LSMinimumSystemVersion='14.0',NSHighResolutionCapable=True,NSPrincipalClass='NSApplication',
               NSHumanReadableCopyright='Branchlight · Local Claude Code usage analysis')
    (contents/'Info.plist').write_bytes(plistlib.dumps(plist))
    run('codesign','--force','--sign','-','--timestamp=none',app)
    run('codesign','--verify','--deep','--strict',app)
    if args.verify:
        run(exe,'--verify')
    if dest.exists():
        prior=tmp/'previous.app'
        dest.rename(prior)
        try:app.rename(dest)
        except BaseException:
            prior.rename(dest)
            raise
    else:app.rename(dest)
    print('Built',dest.name,'+'.join(arches),'· local ad hoc signature')
