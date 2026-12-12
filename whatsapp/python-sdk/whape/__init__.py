"""
Whape - Official Python SDK for the Whape WhatsApp Developer API Gateway.

Zero external dependencies. Includes Strict Anti-Ban Queue, Broadcast Engine,
and WhatsApp Channels / Newsletters support.
"""

from .client import Whape
from .exceptions import (
    WhapeAuthError,
    WhapeError,
    WhapeQuotaExceededError,
    WhapeTimeoutError,
    WhapeValidationError,
)
from .queue import WhapeQueue

__version__ = "1.0.0"
__author__ = "Whape"
__all__ = [
    "Whape",
    "WhapeQueue",
    "WhapeError",
    "WhapeAuthError",
    "WhapeQuotaExceededError",
    "WhapeTimeoutError",
    "WhapeValidationError",
    "__version__",
]
