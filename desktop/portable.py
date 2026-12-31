"""Create an offline desktop archive containing only player-facing files."""
from importlib.metadata import distribution
from pathlib import Path
import sys
from zipfile import ZipFile, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1]


def notices():
    texts = {"Python": (Path(sys.base_prefix) / "LICENSE.txt").read_text(encoding="utf8")}
    for package in ("pywebview", "pythonnet", "clr_loader", "cffi", "bottle", "proxy_tools",
                    "pycparser", "typing_extensions", "pyinstaller", "packaging"):
        dist = distribution(package)
        if package == "proxy_tools":
            texts[package] = f"{dist.metadata['Author']} · {dist.metadata['License']} · {dist.metadata['Home-page']}"
        for file in dist.files or ():
            if ".dist-info" in str(file) and file.name.lower().startswith(("license", "copying")):
                texts[package + " " + dist.version + " " + file.name] = file.read_text(encoding="utf8")
    for name in ("svelte", "katex", "clsx", "esm-env", "devalue"):
        for path in (ROOT / "node_modules" / name).glob("LICENSE*"):
            texts[name] = path.read_text(encoding="utf8")
    return "\n\n".join(f"--- {name} ---\n{body}" for name, body in texts.items())


if __name__ == "__main__":
    out = ROOT / "dist"
    archive = out / "NBTTool-Windows-x64.zip"
    with ZipFile(archive.with_suffix(".tmp"), "w", ZIP_DEFLATED) as z:
        z.write(out / "NBTTool.exe", "NBTTool/NBTTool.exe")
        z.write(ROOT / "README.md", "NBTTool/使用说明.md")
        z.writestr("NBTTool/第三方许可.txt", notices())
    with ZipFile(archive.with_suffix(".tmp")) as z:
        if z.testzip() or len(z.namelist()) != 3:
            raise ValueError("压缩包校验失败")
    archive.with_suffix(".tmp").replace(archive)
    print(archive)
