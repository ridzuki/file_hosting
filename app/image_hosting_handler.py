from __future__ import annotations

import logging

from app.base_handler import BaseHandler
from urllib.parse import urlsplit, parse_qs

logger = logging.getLogger(__name__)


class ImageHostingHandler(BaseHandler):
    """
    Маршруты:
      GET  /                    -> главная страница
      GET  /upload               -> страница загрузки (форма)
      GET  /images                -> страница-каталог загруженных изображений
      GET  /images/<filename>      -> сам файл изображения
      GET  /api/images               -> JSON-список загруженных изображений
      POST /api/upload                -> загрузка нового изображения
      DELETE /api/images/<filename>     -> удаление изображения
    """

    def _path(self) -> str:
        return urlsplit(self.path).path

    def do_GET(self) -> None:
        path = self._path()

        if path == "/":
            self.template_response("index.html")
        elif path in ("/upload", "/upload/"):
            self.template_response("upload.html")
        elif path in ("/images", "/images/"):
            self.template_response("images.html")
        elif path == "/api/images":
            query = parse_qs(urlsplit(self.path).query)

            try:
                page = int(query.get("page", ["1"])[0])
            except ValueError:
                page = 1

            page = max(page, 1)

            limit = 10
            offset = (page - 1) * limit

            images = self.list_images(limit=limit, offset=offset)
            next_images = self.list_images(limit=1, offset=offset + limit)

            self.json_response({
                "images": images,
                "page": page,
                "has_next": len(next_images) > 0,
                "has_prev": page > 1,
            })
        elif path.startswith("/images/"):
            filename = path[len("/images/"):]
            self.send_image_file(filename)
        else:
            self.send_static_file(path)

    def do_POST(self) -> None:
        path = self._path()

        if path == "/api/upload":
            self.handle_upload()
        else:
            self.error_response("Not Found", 404)

    def do_DELETE(self) -> None:
        path = self._path()

        if path.startswith("/api/images/"):
            filename = path[len("/api/images/"):]
            self.handle_delete_image(filename)
        else:
            self.error_response("Not Found", 404)
