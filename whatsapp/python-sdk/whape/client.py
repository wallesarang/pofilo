"""
Official Python SDK for the Whape WhatsApp Developer Gateway.
"""

import json
import logging
import os
import random
import time
import urllib.error
import urllib.parse
import urllib.request
from typing import Any, Callable, Dict, List, Optional, Union

from .exceptions import (
    WhapeAuthError,
    WhapeError,
    WhapeQuotaExceededError,
    WhapeTimeoutError,
    WhapeValidationError,
)
from .queue import WhapeQueue

logger = logging.getLogger("whape")


class _MessagesNamespace:
    def __init__(self, client: "Whape") -> None:
        self._client = client

    def send(self, *args: Any, **kwargs: Any) -> Dict[str, Any]:
        return self._client.send(*args, **kwargs)

    def get_status(self, message_id: str) -> Dict[str, Any]:
        return self._client.get_status(message_id)


class _QuotaNamespace:
    def __init__(self, client: "Whape") -> None:
        self._client = client

    def get(self) -> Dict[str, Any]:
        return self._client.get_quota()


class _ChannelNamespace:
    def __init__(self, client: "Whape") -> None:
        self._client = client

    def send(self, *args: Any, **kwargs: Any) -> Dict[str, Any]:
        return self._client.send_channel(*args, **kwargs)


class Whape:
    """
    Whape WhatsApp Gateway Client.

    Args:
        api_key (str): Your Whape API key (e.g., 'wh_live_...').
                       Defaults to the WHAPE_API_KEY environment variable.
        base_url (str, optional): Custom gateway URL (defaults to 'https://wapi.5araang.in').
        timeout (float, optional): HTTP request timeout in seconds (default: 15.0).
        anti_ban (dict, optional): Anti-ban configuration dict:
            - enabled (bool): Pacing and jitter active (default: True).
            - min_delay_ms (int): Min delay between sends (default: 1500).
            - max_delay_ms (int): Max delay between sends (default: 3800).
            - simulate_typing (bool): Emit typing presence (default: True).
    """

    DEFAULT_BASE_URL = "https://wapi.5araang.in"

    def __init__(
        self,
        api_key: Optional[str] = None,
        base_url: Optional[str] = None,
        timeout: float = 15.0,
        anti_ban: Optional[Dict[str, Any]] = None,
    ) -> None:
        resolved_key = (api_key or os.environ.get("WHAPE_API_KEY", "")).strip()
        if not resolved_key:
            raise WhapeAuthError("A valid Whape API key is required. Pass Whape(api_key='wh_live_...') or set WHAPE_API_KEY.")

        self.api_key = resolved_key
        raw_base = base_url or os.environ.get("WHAPE_BASE_URL") or self.DEFAULT_BASE_URL
        self.base_url = raw_base.rstrip("/")
        self.timeout = float(timeout)

        # Anti-Ban Settings
        anti_ban = anti_ban or {}
        self.anti_ban = {
            "enabled": anti_ban.get("enabled", True),
            "min_delay_ms": int(anti_ban.get("min_delay_ms", anti_ban.get("minDelayMs", 1500))),
            "max_delay_ms": int(anti_ban.get("max_delay_ms", anti_ban.get("maxDelayMs", 3800))),
            "simulate_typing": anti_ban.get("simulate_typing", anti_ban.get("simulateTyping", True)),
        }

        # Background Strict Queue
        self.queue = WhapeQueue(
            client=self,
            enabled=self.anti_ban["enabled"],
            min_delay_ms=self.anti_ban["min_delay_ms"],
            max_delay_ms=self.anti_ban["max_delay_ms"],
            simulate_typing=self.anti_ban["simulate_typing"],
        )

        # SDK Method Namespaces (matching Node SDK)
        self.messages = _MessagesNamespace(self)
        self.quota = _QuotaNamespace(self)
        self.channel = _ChannelNamespace(self)

    def __enter__(self) -> "Whape":
        return self

    def __exit__(self, exc_type: Any, exc_val: Any, exc_tb: Any) -> None:
        self.close()

    def close(self) -> None:
        """Gracefully release resources and queue workers."""
        if hasattr(self, "queue") and self.queue:
            self.queue.close()

    def _request(
        self,
        endpoint: str,
        method: str = "GET",
        data: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        """Perform HTTP request using standard library urllib (0 external dependencies)."""
        clean_endpoint = endpoint if endpoint.startswith("/") else f"/{endpoint}"
        url = f"{self.base_url}{clean_endpoint}"

        headers = {
            "X-API-Key": self.api_key,
            "Accept": "application/json",
            "User-Agent": "whape-python-sdk/1.0.0",
        }

        body_bytes: Optional[bytes] = None
        if data is not None:
            headers["Content-Type"] = "application/json"
            body_bytes = json.dumps(data).encode("utf-8")

        req = urllib.request.Request(
            url=url,
            data=body_bytes,
            headers=headers,
            method=method.upper(),
        )

        try:
            with urllib.request.urlopen(req, timeout=self.timeout) as resp:
                resp_text = resp.read().decode("utf-8")
                try:
                    return json.loads(resp_text) if resp_text else {}
                except json.JSONDecodeError:
                    return {"raw": resp_text, "status": resp.status}

        except urllib.error.HTTPError as http_err:
            raw_err = http_err.read().decode("utf-8")
            err_json: Dict[str, Any] = {}
            try:
                err_json = json.loads(raw_err)
            except Exception:
                pass

            err_msg = err_json.get("error") or err_json.get("message") or f"HTTP {http_err.code}: {http_err.reason}"

            if http_err.code in (401, 403):
                raise WhapeAuthError(err_msg, details=err_json)
            if http_err.code == 429:
                raise WhapeQuotaExceededError(err_msg, details=err_json)
            if http_err.code == 400:
                raise WhapeValidationError(err_msg, details=err_json)

            raise WhapeError(err_msg, status_code=http_err.code, details=err_json)

        except urllib.error.URLError as url_err:
            if isinstance(url_err.reason, TimeoutError) or "timed out" in str(url_err).lower():
                raise WhapeTimeoutError(f"Request timed out after {self.timeout}s")
            raise WhapeError(f"Network error: {url_err.reason}", status_code=500)

        except TimeoutError:
            raise WhapeTimeoutError(f"Request timed out after {self.timeout}s")

    def send(
        self,
        payload: Optional[Dict[str, Any]] = None,
        *,
        to: Optional[str] = None,
        text: Optional[str] = None,
        phone: Optional[str] = None,
        message: Optional[str] = None,
        use_queue: bool = False,
        simulate_typing: Optional[bool] = None,
        min_delay_ms: Optional[int] = None,
        max_delay_ms: Optional[int] = None,
    ) -> Dict[str, Any]:
        """
        Send a WhatsApp text message or OTP code.

        Accepts either a payload dictionary or keyword arguments:
            whape.send(to="+919876543210", text="Hello from Python!")
            whape.send({"to": "+919876543210", "text": "Hello!"})
        """
        if isinstance(payload, dict):
            recipient = str(payload.get("to") or payload.get("phone") or to or phone or "").strip()
            content = str(payload.get("text") or payload.get("message") or text or message or "").strip()
            if "queue" in payload:
                use_queue = bool(payload["queue"])
        else:
            recipient = str(to or phone or "").strip()
            content = str(text or message or "").strip()

        if not recipient:
            raise WhapeValidationError("Recipient phone number is required (pass 'to' or 'phone').")
        if not content:
            raise WhapeValidationError("Message body text is required (pass 'text' or 'message').")

        if use_queue:
            return self.queue.add(
                payload={"to": recipient, "text": content},
                is_channel=False,
                wait=True,
            )

        sim_typing = self.anti_ban["simulate_typing"] if simulate_typing is None else simulate_typing

        body = {
            "phone": recipient,
            "message": content,
            "options": {
                "simulateTyping": sim_typing,
                "minDelayMs": min_delay_ms or self.anti_ban["min_delay_ms"],
                "maxDelayMs": max_delay_ms or self.anti_ban["max_delay_ms"],
            },
        }

        return self._request("/api/v1/send", method="POST", data=body)

    def send_channel(
        self,
        payload: Optional[Dict[str, Any]] = None,
        *,
        channel_id: Optional[str] = None,
        text: Optional[str] = None,
        message: Optional[str] = None,
        use_queue: bool = False,
    ) -> Dict[str, Any]:
        """
        Transmit a message directly to a WhatsApp Channel or Newsletter.

        Example:
            whape.send_channel(channel_id="120363177995644671@newsletter", text="New post!")
        """
        if isinstance(payload, dict):
            raw_channel = str(payload.get("channel_id") or payload.get("channelId") or payload.get("channel") or channel_id or "").strip()
            content = str(payload.get("text") or payload.get("message") or text or message or "").strip()
            if "queue" in payload:
                use_queue = bool(payload["queue"])
        else:
            raw_channel = str(channel_id or "").strip()
            content = str(text or message or "").strip()

        if not raw_channel:
            raise WhapeValidationError("Channel ID is required (pass 'channel_id').")
        if not content:
            raise WhapeValidationError("Message text is required (pass 'text').")

        chan_jid = raw_channel if raw_channel.endswith("@newsletter") else f"{raw_channel}@newsletter"

        if use_queue:
            return self.queue.add(
                payload={"channelId": chan_jid, "text": content},
                is_channel=True,
                wait=True,
            )

        body = {
            "channelId": chan_jid,
            "message": content,
        }

        return self._request("/api/v1/channel/send", method="POST", data=body)

    def broadcast(
        self,
        recipients: List[str],
        message: str,
        on_progress: Optional[Callable[[Dict[str, Any]], None]] = None,
        server_side: bool = False,
        min_delay_ms: Optional[int] = None,
        max_delay_ms: Optional[int] = None,
    ) -> Dict[str, Any]:
        """
        Broadcast messages to a list of recipients with human anti-ban pacing & real-time progress callbacks.

        Example:
            whape.broadcast(
                recipients=["+919876543210", "+919876543211"],
                message="Webinar starting now!",
                on_progress=lambda p: print(f"[{p['percent']}%] Sent to {p['current_recipient']}")
            )
        """
        if not isinstance(recipients, (list, tuple)) or not recipients:
            raise WhapeValidationError("recipients must be a non-empty list of phone numbers.")
        if not message or not str(message).strip():
            raise WhapeValidationError("Message body text is required.")

        content = str(message).strip()

        if server_side:
            return self._request(
                "/api/v1/broadcast",
                method="POST",
                data={"recipients": list(recipients), "message": content},
            )

        # Client-Side anti-ban pacing
        start_time = time.time()
        total = len(recipients)
        results: List[Dict[str, Any]] = []
        sent_count = 0
        failed_count = 0

        pacing_min = min_delay_ms or self.anti_ban["min_delay_ms"]
        pacing_max = max_delay_ms or self.anti_ban["max_delay_ms"]

        for idx, recipient in enumerate(recipients):
            target = str(recipient).strip()
            try:
                is_chan = target.endswith("@newsletter")
                if is_chan:
                    res = self.send_channel(channel_id=target, text=content, use_queue=False)
                else:
                    res = self.send(to=target, text=content, use_queue=False)

                sent_count += 1
                results.append({
                    "recipient": target,
                    "success": True,
                    "messageId": res.get("messageId"),
                    "timestamp": res.get("timestamp"),
                })

                if on_progress:
                    on_progress({
                        "sent": sent_count,
                        "failed": failed_count,
                        "total": total,
                        "percent": int(((idx + 1) / total) * 100),
                        "current_recipient": target,
                        "success": True,
                    })

            except Exception as err:
                failed_count += 1
                results.append({"recipient": target, "success": False, "error": str(err)})

                if on_progress:
                    on_progress({
                        "sent": sent_count,
                        "failed": failed_count,
                        "total": total,
                        "percent": int(((idx + 1) / total) * 100),
                        "current_recipient": target,
                        "success": False,
                        "error": str(err),
                    })

            # Randomized cooldown delay between dispatches (skipped on last item)
            if idx < total - 1 and self.anti_ban["enabled"]:
                sleep_s = random.randint(pacing_min, pacing_max) / 1000.0
                time.sleep(sleep_s)

        duration_ms = int((time.time() - start_time) * 1000)

        return {
            "success": failed_count == 0,
            "total": total,
            "sent": sent_count,
            "failed": failed_count,
            "durationMs": duration_ms,
            "antiBanPaced": True,
            "results": results,
        }

    def get_quota(self) -> Dict[str, Any]:
        """Fetch real-time daily message limits, usage, and remaining credits."""
        res = self._request("/api/user/stats", method="GET")
        limit = res.get("limit") or res.get("today", {}).get("limit") or 200
        used_today = res.get("usedToday") or res.get("today", {}).get("sent") or 0
        remaining = res.get("remainingToday") or max(0, limit - used_today)

        return {
            "limit": limit,
            "usedToday": used_today,
            "remainingToday": remaining,
            "totalSent": res.get("totalSent", 0),
            "plan": res.get("profile", {}).get("plan", "pro"),
        }

    def get_status(self, message_id: Optional[str] = None) -> Dict[str, Any]:
        """Check gateway health or delivery confirmation for a message ID."""
        if message_id:
            return self._request(f"/api/v1/status/{message_id}", method="GET")
        return self._request("/api/v1/status", method="GET")

    def get_queue_status(self) -> Dict[str, Any]:
        """Check server-side anti-ban queue metrics."""
        return self._request("/api/v1/queue/status", method="GET")
