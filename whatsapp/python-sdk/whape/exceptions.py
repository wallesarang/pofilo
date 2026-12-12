"""
Whape SDK Exceptions
"""

from typing import Any, Optional


class WhapeError(Exception):
    """Base exception for all Whape SDK errors."""

    def __init__(
        self,
        message: str,
        status_code: int = 500,
        details: Optional[Any] = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.details = details

    def __repr__(self) -> str:
        return f"{self.__class__.__name__}(message={self.message!r}, status_code={self.status_code})"

    def __str__(self) -> str:
        return f"[{self.status_code}] {self.message}"


class WhapeAuthError(WhapeError):
    """Raised when the API key is missing, invalid, or revoked (HTTP 401/403)."""

    def __init__(self, message: str = "Invalid or revoked Whape API key", details: Optional[Any] = None) -> None:
        super().__init__(message, status_code=401, details=details)


class WhapeQuotaExceededError(WhapeError):
    """Raised when the account's daily message quota limit is reached (HTTP 429)."""

    def __init__(self, message: str = "Daily message quota exceeded", details: Optional[Any] = None) -> None:
        super().__init__(message, status_code=429, details=details)


class WhapeTimeoutError(WhapeError):
    """Raised when a gateway request times out (HTTP 408)."""

    def __init__(self, message: str = "Request to Whape gateway timed out", details: Optional[Any] = None) -> None:
        super().__init__(message, status_code=408, details=details)


class WhapeValidationError(WhapeError):
    """Raised when input parameters (phone, text, channelId) fail validation."""

    def __init__(self, message: str, details: Optional[Any] = None) -> None:
        super().__init__(message, status_code=400, details=details)
