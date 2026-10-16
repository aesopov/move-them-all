#!/usr/bin/env python3
"""Build GamePush independently of export/yandex and its SDK adapter."""
import argparse
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]


def stage_project(destination, source=ROOT):
    """Apply the GamePush autoload only to a private project copy."""
    shutil.copytree(source, destination, ignore=shutil.ignore_patterns(
        '.git', 'export', 'publishing', 'server', 'node_modules', '__pycache__', 'reference'))
    shutil.copytree(source / 'export/templates', destination / 'export/templates')
    project = destination / 'project.godot'
    original = project.read_text()
    for name in ['Sound', 'Platform']:
        filename = name.lower()
        shutil.copy2(source / f'web/gamepush/{filename}.gd', destination / f'scripts/ui/gamepush_{filename}.gd')
        needle = f'{name}="*res://scripts/ui/{filename}.gd"'
        if original.count(needle) != 1:
            raise ValueError(f'Unexpected {name} autoload')
        original = original.replace(needle, f'{name}="*res://scripts/ui/gamepush_{filename}.gd"')
    project.write_text(original)


def package(source, output):
    manifest = json.loads((source / 'asset_packs.json').read_text())
    files = ['index.html', 'index.wasm', 'index.pck', 'asset_packs.json']
    files += [entry['file'] for entry in manifest['themes'].values()]
    files += [p.name for pattern in ['index*.js', 'index*.png', 'index*.ico'] for p in source.glob(pattern)]
    with tempfile.TemporaryDirectory(prefix='pairup-gamepush-package-') as temp:
        stage = Path(temp)
        for name in files:
            if Path(name).is_absolute() or '..' in Path(name).parts:
                raise ValueError('Unsafe pack path')
            target = stage / name
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(source / name, target)
        for path in (ROOT / 'web/gamepush').glob('*.js'):
            shutil.copy2(path, stage / path.name)
        (stage / 'purchase-icons').mkdir()
        for name in ['skips_5.png', 'unlock_world.png', 'unlock_all.png', 'disable_ads.png']:
            shutil.copy2(ROOT / 'assets/ui/purchases' / name, stage / 'purchase-icons' / name)
        html = stage / 'index.html'
        body = html.read_text()
        marker = '<!-- PLATFORM_SCRIPTS -->' if '<!-- PLATFORM_SCRIPTS -->' in body else '</head>'
        if body.count(marker) != 1 or body.count('engine.startGame({') != 1 or body.count('}).then(() => {') != 1:
            raise ValueError('Unexpected Godot web shell')
        scripts = ''.join(f'<script src="{name}.js"></script>\n' for name in ['config', 'navigation', 'purchases', 'shop', 'platform', 'loader'])
        body = body.replace(marker, scripts + ('</head>' if marker == '</head>' else ''))
        body = body.replace('engine.startGame({', 'window.pairUpPlatformReady.then(() => engine.startGame({')
        body = body.replace('}).then(() => {', '})).then(() => {')
        html.write_text(body)
        output.mkdir(parents=True, exist_ok=True)
        archive = output / 'merge-them-all-gamepush.zip'
        pending = archive.with_suffix('.zip.tmp')
        with zipfile.ZipFile(pending, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as bundle:
            for path in sorted(stage.rglob('*')):
                if path.is_file(): bundle.write(path, path.relative_to(stage))
        if pending.stat().st_size > 200_000_000:
            pending.unlink()
            raise ValueError('GamePush 200 MB ZIP limit exceeded')
        pending.replace(archive)
        preview = output / 'web'
        if preview.exists(): shutil.rmtree(preview)
        shutil.copytree(stage, preview)
        print(f'GamePush: {archive} ({archive.stat().st_size / 1048576:.2f} MiB)')
        print(f'Preview: {preview}')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--godot', default='godot')
    parser.add_argument('--output', type=Path, default=ROOT / 'export/gamepush')
    args = parser.parse_args()
    output = args.output.resolve()
    if output == ROOT / 'export' or output == ROOT or output.is_relative_to(ROOT / 'export/yandex'):
        parser.error('Use a separate GamePush output directory')
    with tempfile.TemporaryDirectory(prefix='pairup-gamepush-build-') as temp:
        project = Path(temp) / 'project'
        stage_project(project)
        built = Path(temp) / 'web'
        subprocess.run([sys.executable, str(project / 'tools/build_web.py'), '--godot', args.godot, '--output', str(built)], check=True)
        package(built, output)


if __name__ == '__main__': main()
