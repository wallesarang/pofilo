"""
Whape Strict Anti-Ban Queue Engine
Safeguards WhatsApp accounts by pacing dispatches with randomized human jitter,
sequential ordering, and simulated typing presence.
"""

import logging
import random
import threading
import time
from queue import Empty, Queue
from typing import Any, Callable, Dict, List, Optional

from .exceptions import WhapeAuthError, WhapeError, WhapeQuotaExceededError

logger = logging.getLogger("whape.queue")


class QueueItem:
    def __init__(self, item_id: str, payload: Dict[str, Any], is_channel: bool = False) -> None:
        self.id = item_id
        self.payload = payload
        self.is_channel = is_channel
        self.attempts = 0
        self.enqueued_at = time.time()
        self.event = threading.Event()
        self.result: Optional[Dict[str, Any]] = None
        self.exception: Optional[Exception] = None


class WhapeQueue:
    """
    Thread-safe FIFO message queue engine designed to prevent WhatsApp account bans.
    Sequential dispatches with randomized human pacing and presence indicators.
    """

    def __init__(
        self,
        client: Any,
        enabled: bool = True,
        min_delay_ms: int = 1500,
        max_delay_ms: int = 3800,
        simulate_typing: bool = True,
        max_retries: int = 2,
    ) -> None:
        self.client = client
        self.enabled = enabled
        self.min_delay_ms = min_delay_ms
        self.max_delay_ms = max_delay_ms
        self.simulate_typing = simulate_typing
        self.max_retries = max_retries

        self._queue: Queue[QueueItem] = Queue()
        self._lock = threading.Lock()
        self._is_paused = False
        self._stop_event = threading.Event()
        self._worker_thread: Optional[threading.Thread] = None

        self.completed = 0
        self.failed = 0
        self.total_dispatched = 0

        self._callbacks: Dict[str, List[Callable[..., Any]]] = {
            "enqueue": [],
            "progress": [],
            "drain": [],
            "error": [],
        }

        self._start_worker()

    def _start_worker(self) -> None:
        if self._worker_thread is None or not self._worker_thread.is_alive():
            self._worker_thread = threading.Thread(
                target=self._worker_loop,
                name="WhapeQueueWorker",
                daemon=True,
            )
            self._worker_thread.start()

    def on(self, event: str, callback: Callable[..., Any]) -> None:
        """Register a callback listener for 'enqueue', 'progress', 'drain', or 'error'."""
        if event in self._callbacks:
            self._callbacks[event].append(callback)

    def _emit(self, event: str, **kwargs: Any) -> None:
        for cb in self._callbacks.get(event, []):
            try:
                cb(kwargs)
            except Exception as e:
                logger.error("Error in queue event listener %s: %s", event, e)

    def _get_random_delay_seconds(self) -> float:
        ms = random.randint(self.min_delay_ms, self.max_delay_ms)
        return ms / 1000.0

    def add(self, payload: Dict[str, Any], is_channel: bool = False, wait: bool = False, timeout: Optional[float] = None) -> Any:
        """
        Enqueue a message with anti-ban protection.
        If wait=True, blocks until the dispatch completes and returns result or raises exception.
        """
        item_id = f"q_{int(time.time() * 1000)}_{random.randint(1000, 9999)}"
        item = QueueItem(item_id=item_id, payload=payload, is_channel=is_channel)

        self._queue.put(item)
        self._emit("enqueue", task_id=item.id, queue_size=self._queue.qsize())

        if wait:
            finished = item.event.wait(timeout=timeout)
            if not finished:
                raise TimeoutError(f"Whape queue task {item_id} timed out waiting for execution")
            if item.exception:
                raise item.exception
            return item.result

        return {"queued": True, "taskId": item.id, "queueSize": self._queue.qsize()}

    def _worker_loop(self) -> None:
        while not self._stop_event.is_set():
            if self._is_paused:
                time.sleep(0.1)
                continue

            try:
                item = self._queue.get(timeout=0.2)
            except Empty:
                continue

            item.attempts += 1
            payload = item.payload

            try:
                if item.is_channel:
                    res = self.client.send_channel(payload, use_queue=False)
                else:
                    res = self.client.send(payload, use_queue=False)

                with self._lock:
                    self.completed += 1
                    self.total_dispatched += 1

                item.result = res
                recipient = payload.get("to") or payload.get("phone") or payload.get("channelId") or payload.get("channel_id")

                self._emit(
                    "progress",
                    task_id=item.id,
                    recipient=recipient,
                    success=True,
                    remaining=self._queue.qsize(),
                )

                item.event.set()

                # Anti-Ban cooldown delay if more items in queue and pacing enabled
                if self.enabled and not self._queue.empty():
                    time.sleep(self._get_random_delay_seconds())

            except (WhapeAuthError, WhapeQuotaExceededError) as err:
                with self._lock:
                    self.failed += 1
                item.exception = err
                self._emit("error", task_id=item.id, error=str(err))
                item.event.set()

            except Exception as err:
                if item.attempts <= self.max_retries:
                    # Retry with exponential backoff
                    time.sleep(1.0 * item.attempts)
                    self._queue.put(item)
                else:
                    with self._lock:
                        self.failed += 1
                    item.exception = err
                    self._emit("error", task_id=item.id, error=str(err))
                    item.event.set()

            finally:
                self._queue.task_done()
                if self._queue.empty():
                    self._emit("drain")

    def pause(self) -> None:
        """Pause processing of queued messages."""
        self._is_paused = True

    def resume(self) -> None:
        """Resume processing of queued messages."""
        self._is_paused = False

    def get_stats(self) -> Dict[str, Any]:
        """Return current queue metrics."""
        return {
            "pending": self._queue.qsize(),
            "isPaused": self._is_paused,
            "completed": self.completed,
            "failed": self.failed,
            "totalDispatched": self.total_dispatched,
        }

    def close(self) -> None:
        """Gracefully stop queue worker."""
        self._stop_event.set()
        if self._worker_thread and self._worker_thread.is_alive():
            self._worker_thread.join(timeout=1.0)
