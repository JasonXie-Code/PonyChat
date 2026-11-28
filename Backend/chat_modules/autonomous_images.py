"""Resolve image inputs for the normal chat Agent."""
import base64
from io import BytesIO
import json
import re

import aiosqlite

from .Prompts import AUTONOMOUS_IMAGES_TEXT


CURRENT_IMAGE_GUIDANCE = AUTONOMOUS_IMAGES_TEXT['current_image_guidance']
USER_AVATAR_TOOL = 'read_user_avatar'
USER_AVATAR_GUIDANCE = (
    '按需查看当前聊天用户账号上正在使用的头像原图。当用户询问、请你评价或对话确实需要看头像时，先调用本工具。'
    '它和用户本轮发送的图片是不同来源。按实际看到的图案、颜色和文字回答，不能把头像内容当作用户的真实长相或身份。'
    '只将与本轮有关且有画面依据的观察交给写作模型。没有图像时如实说看不到，不能猜测。'
)
_USER_AVATAR_NAME = re.compile(r'avatar_[A-Za-z0-9_-]+\.(?:jpe?g|png|webp)', re.IGNORECASE)
_USER_AVATAR_MIME_TYPES = {'image/jpeg', 'image/png', 'image/webp'}
_USER_AVATAR_MAX_BYTES = 10 * 1024 * 1024


async def read_user_avatar(db_path, username):
    """Read the active account avatar from storage, before the App's thumbnail endpoint."""
    unavailable = {'status': 'unavailable', 'source': 'current_user_avatar',
                   'note': '当前账号没有可读取的头像原图。'}
    async with aiosqlite.connect(db_path) as conn:
        await conn.execute('BEGIN')
        async with conn.execute('SELECT id, avatar FROM users WHERE username=?', (username,)) as cursor:
            account = await cursor.fetchone()
        if not account:
            return unavailable
        user_id, stored_path = account
        path = str(stored_path or '').removeprefix('/')
        prefix = f'user_data/{username}/avatars/'
        filename = path.removeprefix(prefix)
        if not path.startswith(prefix) or not _USER_AVATAR_NAME.fullmatch(filename):
            return unavailable
        # Legacy avatar blobs are keyed by basename, have no owner column, and
        # used second-based filenames. An ambiguous reference cannot scope the image.
        suffix = '/' + filename
        async with conn.execute(
            """SELECT a.data, a.mime_type FROM avatars AS a
               WHERE a.filename=? AND length(a.data) BETWEEN 1 AND ?
               AND NOT EXISTS (
                   SELECT 1 FROM users AS u
                   WHERE u.id<>? AND substr(u.avatar, -?)=?
               )""",
            (filename, _USER_AVATAR_MAX_BYTES, user_id, len(suffix), suffix),
        ) as cursor:
            image = await cursor.fetchone()
    if not image or image[1] not in _USER_AVATAR_MIME_TYPES:
        return unavailable
    label = {'status': 'original_image', 'source': 'current_user_avatar',
             'note': '这是当前聊天用户正在使用的头像，仅据图像描述，不推断用户的真实身份或外貌。'}
    return {'content': [
        {'type': 'text', 'text': json.dumps(label, ensure_ascii=False)},
        {'type': 'image', 'mimeType': image[1], 'data': base64.b64encode(image[0]).decode('ascii')},
    ]}


async def resolve_image_inputs(urls, db_path):
    result = []
    for url in urls[:4]:
        match = re.fullmatch(r"/api/(admin/assets|assets/stickers)/([A-Za-z0-9_-]+)/file", url)
        if not match:
            chat_image = re.fullmatch(r"/chat_images/([A-Za-z0-9_.-]+)", url)
            if chat_image:
                try:
                    from ..chat_image_transfer import load_chat_image_transfer
                    row = load_chat_image_transfer(chat_image.group(1))
                except (ImportError, ValueError):
                    row = None
                if row is None:
                    async with aiosqlite.connect(db_path) as conn:
                        async with conn.execute("SELECT data,mime_type FROM chat_images WHERE filename=?",
                                                (chat_image.group(1),)) as cursor:
                            row = await cursor.fetchone()
                if row and row[0]:
                    mime = row[1] if str(row[1]).startswith('image/') else 'image/jpeg'
                    result.append('data:' + mime + ';base64,' + base64.b64encode(bytes(row[0])).decode('ascii'))
                continue
            result.append(url)
            continue
        route, asset_id = match.groups()
        async with aiosqlite.connect(db_path) as conn:
            if route == "admin/assets":
                async with conn.execute("SELECT file_data,mime_type FROM media_assets WHERE id=?", (asset_id,)) as cursor:
                    row = await cursor.fetchone()
            else:
                async with conn.execute("SELECT file_data,mime_type,source_asset_id FROM user_sticker_assets WHERE id=?", (asset_id,)) as cursor:
                    row = await cursor.fetchone()
                if row and not row[0] and row[2]:
                    async with conn.execute("SELECT file_data,mime_type FROM media_assets WHERE id=?", (row[2],)) as cursor:
                        row = await cursor.fetchone()
        if row and row[0]:
            mime = row[1] if str(row[1]).startswith("image/") else "image/png"
            result.append("data:" + mime + ";base64," + base64.b64encode(bytes(row[0])).decode("ascii"))
    return result


async def resolve_harness_image_blocks(urls, db_path):
    """Materialize images for the one Harness Agent without visual inference."""
    from PIL import Image

    blocks = []
    for index, value in enumerate(await resolve_image_inputs(urls, db_path), 1):
        if not isinstance(value, str) or not value.startswith('data:image/'):
            continue
        try:
            header, encoded = value.split(',', 1)
            raw = base64.b64decode(encoded, validate=True)
            image = Image.open(BytesIO(raw))
            image.load()
            if max(image.size) > 2560:
                image.thumbnail((2560, 2560))
            if image.mode != 'RGB':
                background = Image.new('RGB', image.size, 'white')
                if image.mode in ('RGBA', 'LA') or (image.mode == 'P' and 'transparency' in image.info):
                    alpha = image.convert('RGBA')
                    background.paste(alpha, mask=alpha.getchannel('A'))
                    image = background
                else:
                    image = image.convert('RGB')
            output = BytesIO()
            image.save(output, format='JPEG', quality=75, optimize=True)
            encoded = base64.b64encode(output.getvalue()).decode('ascii')
            media_type = 'image/jpeg'
        except (ValueError, OSError, base64.binascii.Error):
            continue
        blocks.append({'type': 'image', 'mimeType': media_type, 'data': encoded})
    return blocks
