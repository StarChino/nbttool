"""Sparse Java Edition structure templates for Create on Minecraft 1.21.1."""

import gzip
import re
import struct
from collections.abc import Iterable, Mapping
from io import BytesIO

DATA_VERSION = 3955
LIMITS = (200, 142, 200)
Point = tuple[int, int, int]
_ID = re.compile(r"[a-z0-9_.-]+:[a-z0-9_./-]+")
_TOKEN = re.compile(r"[a-z0-9_]+")
_EMPTY = {"minecraft:air", "minecraft:void_air", "minecraft:cave_air",
          "minecraft:structure_void"}


def _string(value: str) -> bytes:
    # Registry names and block state tokens use the ASCII subset of Java UTF.
    data = value.encode("ascii")
    if len(data) > 65535:
        raise ValueError("NBT 字符串过长")
    return struct.pack(">H", len(data)) + data


def _vector(point: Point) -> bytes:
    return struct.pack(">Biiii", 3, 3, *point)  # List<Int>, length 3


def _palette_entry(block: str, properties: Mapping[str, str]) -> bytes:
    if not isinstance(block, str) or not _ID.fullmatch(block) or block in _EMPTY:
        raise ValueError("请指定有效的非空气方块 ID")
    entry = bytearray(b"\x08" + _string("Name") + _string(block))
    if properties:
        entry += b"\x0a" + _string("Properties")
        for key, value in sorted(properties.items()):
            if not all(isinstance(s, str) and _TOKEN.fullmatch(s) for s in (key, value)):
                raise ValueError("方块状态必须使用小写注册字符串")
            entry += b"\x08" + _string(key) + _string(value)
        entry += b"\x00"
    return bytes(entry) + b"\x00"


def encode_schematic(size: Point, positions: Iterable[Point], block: str,
                     properties: Mapping[str, str] | None = None) -> bytes:
    """Encode one material. Local (x,y,z) starts at the minimum corner, Y up.

    Size is explicit to preserve empty margins. Unlisted cells stay unspecified
    rather than requesting that existing blocks be replaced with air.
    """
    check_size(size)
    entry = _palette_entry(block, properties or {})
    points = set()
    for p in positions:
        if len(p) != 3 or any(type(v) is not int or not 0 <= v < n for v, n in zip(p, size)):
            raise ValueError(f"无效或越界坐标 {p}")
        if tuple(p) in points:
            raise ValueError(f"重复坐标 {p}")
        points.add(tuple(p))
    if not points:
        raise ValueError("蓝图至少需要一个方块")

    ordered = sorted(points, key=lambda p: (p[1], p[0], p[2]))
    return _encode(size, entry, len(points), ordered)


def check_size(size):
    if len(size) != 3 or any(type(n) is not int or not 1 <= n <= limit
                             for n, limit in zip(size, LIMITS)):
        raise ValueError("X、Z 为 1 至 200 格，Y 为 1 至 142 格")


def encode_grid(size, block, properties, bits=None):
    """A packed grid has one bit per cell in X,Y,Z order. None means solid."""
    check_size(size)
    w, h, length = size
    total = w*h*length
    if bits is not None:
        if len(bits) != (total+7)//8 or (total%8 and bits[-1] >> (total%8)):
            raise ValueError("方块位图长度或填充位错误")
        count = sum(b.bit_count() for b in bits)
        if not count:
            raise ValueError("蓝图至少需要一个方块")
    else:
        count = total

    def coordinates():
        for y in range(h):
            for x in range(w):
                start = (x*h+y)*length
                for z in range(length):
                    i = start+z
                    if bits is None or bits[i >> 3] & (1 << (i & 7)):
                        yield x, y, z

    return _encode(size, _palette_entry(block, properties or {}), count, coordinates())


def _encode(size, entry, count, ordered):
    output = BytesIO()
    with gzip.GzipFile(fileobj=output, mode="wb", mtime=0, compresslevel=3) as stream:
        stream.write(b"\x0a\x00\x00")  # unnamed root compound
        stream.write(b"\x03" + _string("DataVersion") + struct.pack(">i", DATA_VERSION))
        stream.write(b"\x09" + _string("size") + _vector(size))
        stream.write(b"\x09" + _string("palette") + struct.pack(">Bi", 10, 1) + entry)
        stream.write(b"\x09" + _string("blocks") + struct.pack(">Bi", 10, count))
        pos = b"\x09" + _string("pos")
        state = b"\x03" + _string("state") + struct.pack(">i", 0) + b"\x00"
        batch = bytearray()
        for point in ordered:
            batch.extend(pos + _vector(point) + state)
            if len(batch) >= 65536:
                stream.write(batch)
                batch.clear()
        stream.write(batch)
        stream.write(b"\x09" + _string("entities") + struct.pack(">Bi", 0, 0))
        stream.write(b"\x00")
    return output.getvalue()
