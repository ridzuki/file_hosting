from __future__ import annotations

import json
import logging
import mimetypes
import os
import uuid
from http.server import BaseHTTPRequestHandler
from pathlib import Path

from multipart import MultipartParser, parse_options_header
from PIL import Image, UnidentifiedImageError

from app.settings import (
    IMAGE_EXTENSIONS,
    MAX_FILE_SIZE,
    MAX_REQUEST_SIZE,
    MEDIA_PATH,
    PILLOW_FORMAT_BY_EXT,
    STATIC_PATH,
)

logger = logging.getLogger(__name__)


class BaseHandler(BaseHTTPRequestHandler):

    server_version = "ImageHostingServer/0.2"

    def respond(self, data: str | bytes, content_type: str = "text/html",
                status_code: int = 200) -> None:
        body = data if isinstance(data, bytes) else data.encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def html_response(self, data: str | bytes, status_code: int = 200) -> None:
        self.respond(data, "text/html; charset=utf-8", status_code)

    def json_response(self, data: dict | list, status_code: int = 200) -> None:
        self.respond(json.dumps(data, ensure_ascii=False), "application/json",
                     status_code)

    def error_response(self, message: str, status_code: int = 400) -> None:
        self.json_response({"error": message}, status_code)


    @staticmethod
    def _guess_content_type(filename: str) -> str:
        content_type, _ = mimetypes.guess_type(filename)
        return content_type or "application/octet-stream"

    def _send_file_from(self, base_dir: Path, relative_path: str) -> None:

        target = (base_dir / relative_path.lstrip("/")).resolve()
        try:
            target.relative_to(base_dir.resolve())
        except ValueError:
            self.error_response("Forbidden", 403)
            return

        if not target.is_file():
            self.error_response("Not Found", 404)
            return

        self.respond(target.read_bytes(), self._guess_content_type(target.name))

    def template_response(self, template_filename: str) -> None:
        self._send_file_from(STATIC_PATH, template_filename)

    def send_static_file(self, relative_path: str) -> None:
        self._send_file_from(STATIC_PATH, relative_path)

    def send_image_file(self, filename: str) -> None:
        self._send_file_from(MEDIA_PATH, filename)

    @staticmethod
    def list_images(limit: int = 10, offset: int = 0) -> list[dict]:
        all_paths = [
            path for path in sorted(MEDIA_PATH.iterdir(), key=os.path.getmtime, reverse=True)
            if path.is_file() and not path.name.startswith(".")
        ]

        images = []
        for path in all_paths[offset:offset + limit]:
            images.append({
                "filename": path.name,
                "url": f"/images/{path.name}",
                "size": path.stat().st_size,
            })

        return images

    @staticmethod
    def _split_extension(filename: str) -> str:
        return Path(filename).suffix.lower().lstrip(".")

    def _validate_extension(self, original_filename: str) -> str | None:
        ext = self._split_extension(original_filename)
        if ext not in IMAGE_EXTENSIONS:
            return None
        return ext

    @staticmethod
    def _is_valid_image(file_path: Path, expected_ext: str) -> bool:
        expected_format = PILLOW_FORMAT_BY_EXT[expected_ext]
        try:
            with Image.open(file_path) as img:
                img.verify()
            with Image.open(file_path) as img:
                return img.format == expected_format
        except (UnidentifiedImageError, OSError):
            return False

    def handle_upload(self) -> None:
        content_length = int(self.headers.get("Content-Length") or 0)

        if content_length <= 0:
            self.error_response("Пустое тело запроса", 400)
            return

        if content_length > MAX_REQUEST_SIZE:
            self.error_response(
                f"Файл слишком большой. Максимальный размер — "
                f"{MAX_FILE_SIZE // (1024 * 1024)} МБ", 400)
            logger.error("Ошибка: превышен максимальный размер файла "
                         "(%s байт)", content_length)
            return

        content_type, options = parse_options_header(
            self.headers.get("Content-Type", ""))

        if content_type != "multipart/form-data" or "boundary" not in options:
            self.error_response(
                "Ожидается запрос multipart/form-data с файлом", 400)
            return

        parser = MultipartParser(self.rfile, boundary=options["boundary"],
                                 content_length=content_length)

        file_part = None
        for part in parser:
            if part.filename and file_part is None:
                file_part = part
            else:
                part.close()

        if file_part is None:
            self.error_response("Файл не найден в запросе", 400)
            logger.error("Ошибка: в запросе не найден файл для загрузки")
            return

        original_filename = file_part.filename
        ext = self._validate_extension(original_filename)
        if ext is None:
            self.error_response(
                f"Неподдерживаемый формат файла. Разрешены: "
                f"{', '.join(IMAGE_EXTENSIONS)}", 400)
            logger.error("Ошибка: неподдерживаемый формат файла (%s)",
                         original_filename)
            return

        if file_part.size > MAX_FILE_SIZE:
            self.error_response(
                f"Файл слишком большой. Максимальный размер — "
                f"{MAX_FILE_SIZE // (1024 * 1024)} МБ", 400)
            logger.error("Ошибка: файл %s превышает максимальный размер "
                         "(%s байт)", original_filename, file_part.size)
            return

        unique_name = f"{uuid.uuid4().hex}.{ext}"
        destination = MEDIA_PATH / unique_name
        file_part.save_as(str(destination))
        file_part.close()

        if not self._is_valid_image(destination, ext):
            destination.unlink(missing_ok=True)
            self.error_response(
                "Файл повреждён или не является изображением заявленного "
                "формата", 400)
            logger.error("Ошибка: файл %s не прошёл проверку содержимого",
                         original_filename)
            return

        url = f"/images/{unique_name}"
        logger.info("Успех: изображение %s загружено.", unique_name)
        self.json_response({
            "filename": unique_name,
            "original_filename": original_filename,
            "url": url,
        }, 201)

    def handle_delete_image(self, filename: str) -> None:
        if "/" in filename or "\\" in filename or filename in (".", ".."):
            self.error_response("Некорректное имя файла", 400)
            return

        target = MEDIA_PATH / filename
        if not target.is_file():
            self.error_response("Файл не найден", 404)
            return

        target.unlink()
        logger.info("Успех: изображение %s удалено.", filename)
        self.json_response({"filename": filename, "deleted": True})
