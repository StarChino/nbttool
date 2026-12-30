from pathlib import Path
root = Path(SPECPATH).parent
a = Analysis([str(root / "desktop/main.py")], pathex=[str(root)],
             datas=[(str(root / "build/ui/index.html"), ".")])
exe = EXE(PYZ(a.pure), a.scripts, a.binaries, a.datas,
          name="NBTTool", console=False, upx=False)
