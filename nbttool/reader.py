"""Bounded reader for the simple Java structure subset supported by the editor."""
import gzip
from io import BytesIO
import struct
import zlib

from .schematic import DATA_VERSION, _EMPTY, _palette_entry

MAX_EDGE = 48
MAX_BYTES = 8 * 1024 * 1024
MAX_BLOCKS = MAX_EDGE ** 3


class _Reader:
    def __init__(self, data):
        self.stream = BytesIO(data)
        self.remaining = MAX_BLOCKS * 7 + 16384

    def take(self, length):
        data = self.stream.read(length)
        if len(data) != length:
            raise ValueError("NBT 数据不完整")
        return data

    def string(self):
        return self.take(int.from_bytes(self.take(2), 'big')).decode('utf-8')

    def read(self, tag, depth=0):
        self.remaining -= 1
        if depth > 8 or self.remaining < 0:
            raise ValueError("蓝图嵌套过深或内容过多")
        if tag == 3:
            return int.from_bytes(self.take(4), 'big', signed=True)
        if tag == 8:
            return self.string()
        if tag == 9:
            kind, length = struct.unpack('>Bi', self.take(5))
            if not 0 <= length <= MAX_BLOCKS:
                raise ValueError("列表过长或长度无效")
            return [self.read(kind, depth+1) for _ in range(length)]
        if tag == 10:
            obj = {}
            while kind := self.take(1)[0]:
                key = self.string()
                if key in obj:
                    raise ValueError("NBT 字段重复")
                if key == 'nbt':
                    raise ValueError("暂不支持带方块实体或实体数据的蓝图")
                obj[key] = self.read(kind, depth+1)
            return obj
        raise ValueError("蓝图包含暂不支持的 NBT 类型")


def _vector(v):
    return isinstance(v, list) and len(v) == 3 and all(type(i) is int for i in v)


def _decode(root):
    if 'palettes' in root:
        raise ValueError("暂不支持多个调色板")
    if root.get('entities', []) != []:
        raise ValueError("暂不支持带实体的蓝图")
    if root.get('DataVersion') != DATA_VERSION:
        raise ValueError("仅支持 Java 1.21.1 结构版本 3955")
    if root.keys() - {'size', 'palette', 'blocks', 'entities', 'DataVersion'}:
        raise ValueError("蓝图含有无法保留的额外字段")
    size = root['size']
    if not _vector(size) or not all(1 <= n <= MAX_EDGE for n in size):
        raise ValueError("仅支持各边 1 至 48 格的结构")
    palette, blocks = root['palette'], root['blocks']
    if not isinstance(palette, list) or not isinstance(blocks, list):
        raise ValueError("调色板或方块列表无效")
    used = set()
    points = []
    material = None
    for entry in blocks:
        if not isinstance(entry, dict) or entry.keys() != {'pos', 'state'}:
            raise ValueError("方块数据格式不支持")
        p, state = entry['pos'], entry['state']
        if not _vector(p) or any(i < 0 or i >= n for i, n in zip(p, size)):
            raise ValueError("方块坐标越界")
        if tuple(p) in used:
            raise ValueError("蓝图含重复坐标")
        used.add(tuple(p))
        if type(state) is not int or not 0 <= state < len(palette):
            raise ValueError("调色板索引无效")
        item = palette[state]
        if not isinstance(item, dict) or item.keys() - {'Name', 'Properties'}:
            raise ValueError("方块状态格式不支持")
        if item['Name'] in _EMPTY:
            continue
        if material is None:
            material = item
        elif item != material:
            raise ValueError("仅支持单一方块和单一状态，当前设计已保留")
        points.append(p)
    if not points:
        raise ValueError("蓝图没有可用方块")
    block, props = material['Name'], material.get('Properties', {})
    if not isinstance(props, dict):
        raise ValueError("方块属性格式错误")
    _palette_entry(block, props)
    return dict(size=size, block=block, properties=props, points=points)


def read_schematic(path):
    if path.stat().st_size > MAX_BYTES:
        raise ValueError("压缩文件超过 8 MiB")
    try:
        with gzip.open(path, 'rb') as file:
            raw = file.read(MAX_BYTES+1)
        if len(raw) > MAX_BYTES:
            raise ValueError("解压后的蓝图超过 8 MiB")
        reader = _Reader(raw)
        if reader.take(1) != b'\x0a':
            raise ValueError("需要 Java 版结构蓝图")
        reader.string()
        root = reader.read(10)
        if reader.stream.read(1):
            raise ValueError("蓝图尾部存在额外数据")
        return _decode(root)
    except (EOFError, gzip.BadGzipFile, zlib.error, UnicodeError, KeyError, TypeError) as exc:
        raise ValueError("无法读取，请检查是否为完整的压缩结构蓝图") from exc
