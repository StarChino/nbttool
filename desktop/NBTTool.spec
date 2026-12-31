from pathlib import Path
import runpy
root = Path(SPECPATH).parent
license_path = Path(workpath) / "third-party.txt"
license_path.write_text(runpy.run_path(str(root / "desktop/portable.py"))["notices"](), encoding="utf8")
a = Analysis([str(root / "desktop/main.py")], pathex=[str(root)],
             datas=[(str(root / "build/ui/index.html"), "."),(str(license_path), ".")])
exe = EXE(PYZ(a.pure), a.scripts, a.binaries, a.datas,
          name="NBTTool", version=str(root / "desktop/version.txt"), console=False, upx=False)
