"""User-visible service errors. The transport formats the response."""


class ApiError(Exception):
    """An error with a message meant for the client."""

    status_code: int = 400
    message: str = 'Некоректний запит'

    def __init__(self, message: str | None = None) -> None:
        self.message = message or self.message
        super().__init__(self.message)


class BadRequest(ApiError):
    status_code = 400


class NotAuthenticated(ApiError):
    status_code = 401
    message = 'Потрібен вхід в акаунт'


class NotFound(ApiError):
    status_code = 404
    message = 'Не знайдено'


class Conflict(ApiError):
    status_code = 409
