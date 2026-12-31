"""Windows desktop host. All user-selected file paths stay on the Python side."""
from pathlib import Path
from base64 import b64decode
import ctypes
import os
import sys
import tempfile
import webbrowser

if not getattr(sys, "frozen", False):
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from nbttool.schematic import encode_grid, encode_schematic


def encode_design(size, block, properties, points):
    if points is None or isinstance(points, str):
        bits = None if points is None else b64decode(points, validate=True)
        return encode_grid(size, block, properties, bits)
    return encode_schematic(tuple(size), points, block, properties)


class Bridge:
    def notices(self):
        if getattr(sys, "frozen", False):
            return Path(__file__).with_name("third-party.txt").read_text(encoding="utf8")
        from desktop.portable import notices
        return notices()

    def open_repo(self):
        webbrowser.open("https://github.com/StarChino/nbttool")

    def export_design(self, size, block, properties, points):
        import webview
        paths = self._window.create_file_dialog(
            webview.FileDialog.SAVE, save_filename="structure.nbt",
            file_types=("NBT (*.nbt)",))
        if not paths:
            return ""
        path = Path(paths[0] if not isinstance(paths, str) else paths)
        if path.suffix != ".nbt":
            raise ValueError("请使用小写 .nbt 扩展名")
        data = encode_design(size, block, properties, points)
        with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as file:
            temp = Path(file.name)
        try:
            temp.write_bytes(data)
            temp.replace(path)
        finally:
            temp.unlink(missing_ok=True)
        return path.name


def main():
    import webview
    root = Path(__file__).resolve().parent
    page = root / "index.html" if getattr(sys, "frozen", False) else root.parent / "build/ui/index.html"
    bridge = Bridge()
    window = webview.create_window("NBTTool", html=page.read_text(encoding="utf-8"),
                                   width=1300, height=830, min_size=(960, 640), js_api=bridge)
    bridge._window = window
    storage = Path(os.environ["LOCALAPPDATA"]) / "NBTTool" / "WebView2"
    webview.start(gui="edgechromium", storage_path=str(storage), private_mode=False)


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        if sys.stderr:
            raise
        ctypes.windll.user32.MessageBoxW(None, str(exc), "NBTTool 启动失败", 0x10)
        sys.exit(1)
