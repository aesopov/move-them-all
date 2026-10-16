import json
from pathlib import Path
import tempfile
import unittest
import zipfile
from build_gamepush import package, stage_project

class GamePushPackageTests(unittest.TestCase):
    def test_audio_override_only_changes_staged_project(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp);source=root/'source';source.mkdir()
            for name in ['export/templates','scripts/ui','web/gamepush','web/yandex']:
                (source/name).mkdir(parents=True)
            original='[autoload]\nSound="*res://scripts/ui/sound.gd"\nPlatform="*res://scripts/ui/platform.gd"\n'
            (source/'project.godot').write_text(original)
            (source/'scripts/ui/sound.gd').write_text('original sound')
            (source/'web/gamepush/sound.gd').write_text('GamePush subclass')
            (source/'web/gamepush/platform.gd').write_text('GamePush readiness')
            (source/'web/yandex/platform.js').write_text('Yandex adapter')
            (source/'export/templates/web-release.zip').write_text('template')
            stage_project(root/'stage',source)
            self.assertEqual((source/'project.godot').read_text(),original)
            self.assertEqual((root/'stage/scripts/ui/sound.gd').read_text(),'original sound')
            self.assertIn('scripts/ui/gamepush_platform.gd',(root/'stage/project.godot').read_text())
            self.assertIn('scripts/ui/gamepush_sound.gd',(root/'stage/project.godot').read_text())
            self.assertEqual((root/'stage/scripts/ui/gamepush_sound.gd').read_text(),'GamePush subclass')
            self.assertEqual((root/'stage/web/yandex/platform.js').read_text(),'Yandex adapter')

    def test_sdk_isolation_and_worklets(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp);source=root/'source';source.mkdir();(source/'packs').mkdir()
            for name in ['index.js','index.wasm','index.pck','index.audio.worklet.js','packs/world.pck']:
                (source/name).write_text('test')
            (source/'asset_packs.json').write_text(json.dumps({'themes':{'world':{'file':'packs/world.pck'}}}))
            (source/'index.html').write_text('<head><!-- PLATFORM_SCRIPTS --></head><script>engine.startGame({}).then(() => {});</script>')
            (source/'yandex_bridge.js').write_text('must not be copied')
            (source/'index.pck.gz').write_text('duplicate')
            package(source,root/'gamepush')
            with zipfile.ZipFile(root/'gamepush/merge-them-all-gamepush.zip') as z:
                self.assertIsNone(z.testzip())
                self.assertNotIn('yandex_bridge.js',z.namelist())
                self.assertNotIn('index.pck.gz',z.namelist())
                self.assertIn('index.audio.worklet.js',z.namelist())
                self.assertIn('packs/world.pck',z.namelist())
                html=z.read('index.html').decode()
                self.assertNotIn('/sdk.js',html)
                self.assertIn('window.pairUpPlatformReady.then(() => engine.startGame',html)
                self.assertLess(html.index('platform.js'),html.index('loader.js'))
                self.assertLess(html.index('purchases.js'),html.index('shop.js'))
                for name in ['platform.js','purchases.js','shop.js','loader.js']:
                    self.assertNotIn('GodotYandexBridge',z.read(name).decode())

if __name__=='__main__': unittest.main()
