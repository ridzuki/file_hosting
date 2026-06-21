import logging
from http.server import ThreadingHTTPServer

from app.image_hosting_handler import ImageHostingHandler
from app.settings import HOST, LOG_FILE, PORT

logging.basicConfig(
    level=logging.INFO,
    format="[%(asctime)s] %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
    handlers=[
        logging.StreamHandler(),
        logging.FileHandler(LOG_FILE, encoding="utf-8"),
    ],
)

logger = logging.getLogger(__name__)


def run(server_address: tuple[str, int] = (HOST, PORT),
        server_class=ThreadingHTTPServer,
        handler_class=ImageHostingHandler) -> None:
    httpd = server_class(server_address, handler_class)
    logger.info("Запуск сервера на %s:%s", *server_address)

    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        logger.info("Сервер остановлен пользователем")
    finally:
        httpd.server_close()


if __name__ == "__main__":
    run()
