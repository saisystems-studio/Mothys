# import os

# import httpx
# from dotenv import load_dotenv

# load_dotenv()

# NEXUS_BASE_URL = os.getenv(
#     "NEXUS_BASE_URL",
#     "https://saitallyexpert.in/nexus/api/integrations/v1",
# ).rstrip("/")
# NEXUS_CLIENT_ID = os.getenv("NEXUS_CLIENT_ID", "")
# NEXUS_CLIENT_SECRET = os.getenv("NEXUS_CLIENT_SECRET", "")
# NEXUS_PROJECT_CODE = os.getenv("NEXUS_PROJECT_CODE", "MOTHYS")

# TIMEOUT_SECONDS = 15


# class NexusError(Exception):
#     """Raised when Nexus rejects a request or cannot be reached."""

#     def __init__(
#         self,
#         code: str,
#         message: str,
#         status_code: int = 502,
#         fields: dict | None = None,
#         request_id: str | None = None,
#     ):
#         super().__init__(message)
#         self.code = code
#         self.message = message
#         self.status_code = status_code
#         self.fields = fields
#         self.request_id = request_id


# def _post(path: str, payload: dict) -> dict:
#     if not NEXUS_CLIENT_ID or not NEXUS_CLIENT_SECRET:
#         raise NexusError(
#             "NEXUS_NOT_CONFIGURED",
#             "Nexus credentials are not configured on the server.",
#             500,
#         )

#     headers = {
#         "Content-Type": "application/json",
#         "X-Client-Id": NEXUS_CLIENT_ID,
#         "X-Client-Secret": NEXUS_CLIENT_SECRET,
#     }

#     try:
#         response = httpx.post(
#             f"{NEXUS_BASE_URL}{path}",
#             json=payload,
#             headers=headers,
#             timeout=TIMEOUT_SECONDS,
#         )
#     except httpx.HTTPError:
#         raise NexusError(
#             "NEXUS_UNREACHABLE",
#             "Could not reach the Nexus server. Please try again.",
#             503,
#         )

#     try:
#         body = response.json()
#     except ValueError:
#         body = {}

#     if response.status_code >= 400 or not body.get("ok"):
#         error = body.get("error") or {}
#         raise NexusError(
#             error.get("code", "NEXUS_ERROR"),
#             error.get("message", "Nexus returned an error."),
#             response.status_code,
#             error.get("fields"),
#             body.get("request_id"),
#         )

#     return body.get("data") or {}


# def register_customer(
#     *,
#     external_customer_id: str,
#     customer_name: str,
#     email: str,
#     contact_number: str,
# ) -> dict:
#     """
#     POST /customers/register  (HTTP 201 on success)
#     Returns: status, customer_id, license_id, serial_number, user_id,
#              license_type, license_state, expires_at, welcome_email
#     Nexus generates the User ID and password and emails them to the customer.
#     """
#     return _post(
#         "/customers/register",
#         {
#             "project_code": NEXUS_PROJECT_CODE,
#             "external_customer_id": external_customer_id,
#             "customer_name": customer_name,
#             "email": email,
#             "contact_number": contact_number,
#         },
#     )


# def verify_login(*, user_id: str, password: str, device_id: str) -> dict:
#     """
#     POST /auth/verify
#     Returns: verified, device_authorized, session_id, customer_id,
#              external_customer_id, user_id, name, email,
#              must_change_password, license{...}, active_devices
#     """
#     return _post(
#         "/auth/verify",
#         {
#             "project_code": NEXUS_PROJECT_CODE,
#             "user_id": user_id,
#             "password": password,
#             "device_id": device_id,
#         },
#     )
# def validate_license(*, user_id: str) -> dict:
#     """
#     POST /licenses/validate
#     Returns current Nexus license and subscription information.
#     """
#     return _post(
#         "/licenses/validate",
#         {
#             "project_code": NEXUS_PROJECT_CODE,
#             "user_id": user_id,
#         },
#     )


import base64
import json
import os
import time
from uuid import uuid4

import httpx
from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from dotenv import load_dotenv

load_dotenv()

NEXUS_BASE_URL = os.getenv(
    "NEXUS_BASE_URL",
    "https://saitallyexpert.in/nexus/api/integrations/v1",
).rstrip("/")
NEXUS_CLIENT_ID = os.getenv("NEXUS_CLIENT_ID", "")
NEXUS_CLIENT_SECRET = os.getenv("NEXUS_CLIENT_SECRET", "")
NEXUS_PROJECT_CODE = os.getenv("NEXUS_PROJECT_CODE", "MOTHYS")

# Change password (AES-256-GCM)
NEXUS_CHANGE_PASSWORD_URL = os.getenv(
    "NEXUS_CHANGE_PASSWORD_URL",
    "https://saiinfosysmdu.in/nexus/api/integrations/v1/auth/change-password",
)
NEXUS_CPW_KEY = os.getenv("NEXUS_CPW_KEY", "")  # base64 of the 32-byte key
NEXUS_CPW_KID = os.getenv("NEXUS_CPW_KID", "mothys-key-v1")

TIMEOUT_SECONDS = 15


class NexusError(Exception):
    """Raised when Nexus rejects a request or cannot be reached."""

    def __init__(
        self,
        code: str,
        message: str,
        status_code: int = 502,
        fields: dict | None = None,
        request_id: str | None = None,
    ):
        super().__init__(message)
        self.code = code
        self.message = message
        self.status_code = status_code
        self.fields = fields
        self.request_id = request_id


def _headers() -> dict:
    if not NEXUS_CLIENT_ID or not NEXUS_CLIENT_SECRET:
        raise NexusError(
            "NEXUS_NOT_CONFIGURED",
            "Nexus credentials are not configured on the server.",
            500,
        )

    return {
        "Content-Type": "application/json",
        "X-Client-Id": NEXUS_CLIENT_ID,
        "X-Client-Secret": NEXUS_CLIENT_SECRET,
    }


def _send(url: str, payload: dict):
    headers = _headers()

    try:
        response = httpx.post(
            url, json=payload, headers=headers, timeout=TIMEOUT_SECONDS
        )
    except httpx.HTTPError:
        raise NexusError(
            "NEXUS_UNREACHABLE",
            "Could not reach the Nexus server. Please try again.",
            503,
        )

    try:
        body = response.json()
    except ValueError:
        body = {}

    if not isinstance(body, dict):
        body = {}

    return response.status_code, body


def _error_from(body: dict, status_code: int) -> NexusError:
    error = body.get("error") or {}
    return NexusError(
        error.get("code") or body.get("code") or "NEXUS_ERROR",
        error.get("message") or body.get("message") or "Nexus returned an error.",
        status_code,
        error.get("fields"),
        body.get("request_id"),
    )


def _post(path: str, payload: dict) -> dict:
    status_code, body = _send(f"{NEXUS_BASE_URL}{path}", payload)

    if status_code >= 400 or not body.get("ok"):
        raise _error_from(body, status_code)

    return body.get("data") or {}


def register_customer(
    *,
    external_customer_id: str,
    customer_name: str,
    email: str,
    contact_number: str,
) -> dict:
    """
    POST /customers/register  (HTTP 201 on success)
    Returns: status, customer_id, license_id, serial_number, user_id,
             license_type, license_state, expires_at, welcome_email
    Nexus generates the User ID and password and emails them to the customer.
    """
    return _post(
        "/customers/register",
        {
            "project_code": NEXUS_PROJECT_CODE,
            "external_customer_id": external_customer_id,
            "customer_name": customer_name,
            "email": email,
            "contact_number": contact_number,
        },
    )


def verify_login(*, user_id: str, password: str, device_id: str) -> dict:
    """
    POST /auth/verify
    Returns: verified, device_authorized, session_id, customer_id,
             external_customer_id, user_id, name, email,
             must_change_password, license{...}, active_devices
    """
    return _post(
        "/auth/verify",
        {
            "project_code": NEXUS_PROJECT_CODE,
            "user_id": user_id,
            "password": password,
            "device_id": device_id,
        },
    )


def validate_license(*, user_id: str) -> dict:
    """
    POST /licenses/validate
    Returns current Nexus license and subscription information.
    """
    return _post(
        "/licenses/validate",
        {
            "project_code": NEXUS_PROJECT_CODE,
            "user_id": user_id,
        },
    )


def _load_key() -> bytes:
    try:
        key = base64.b64decode(NEXUS_CPW_KEY, validate=True)
    except ValueError:
        key = b""

    if len(key) != 32:
        raise NexusError(
            "PASSWORD_CHANGE_NOT_CONFIGURED",
            "Password change is not available yet.",
            501,
        )

    return key


def _aad(direction: str, kid, timestamp, request_id, http_status=None) -> bytes:
    parts = [
        "nexus.cpw", "1", direction, NEXUS_PROJECT_CODE,
        NEXUS_CLIENT_ID, str(kid), str(timestamp), str(request_id),
    ]
    if http_status is not None:
        parts.append(str(http_status))
    return "|".join(parts).encode()


def change_password(
    *, user_id: str, current_password: str, new_password: str
) -> dict:
    """POST /auth/change-password with an AES-256-GCM encrypted body."""
    cipher = AESGCM(_load_key())
    nonce = os.urandom(12)
    timestamp = int(time.time())
    request_id = str(uuid4())

    plaintext = json.dumps({
        "project_code": NEXUS_PROJECT_CODE,
        "user_id": user_id,
        "current_password": current_password,
        "new_password": new_password,
    }).encode()

    sealed = cipher.encrypt(
        nonce, plaintext, _aad("req", NEXUS_CPW_KID, timestamp, request_id)
    )

    def b64(raw: bytes) -> str:
        return base64.b64encode(raw).decode()

    status_code, body = _send(NEXUS_CHANGE_PASSWORD_URL, {
        "version": "1",
        "kid": NEXUS_CPW_KID,
        "nonce": b64(nonce),
        "ciphertext": b64(sealed[:-16]),
        "tag": b64(sealed[-16:]),
        "timestamp": timestamp,
        "request_id": request_id,
    })

    # Some errors may come back unencrypted. These are never treated as success.
    if "ciphertext" not in body:
        if status_code >= 400:
            raise _error_from(body, status_code)
        raise NexusError("INVALID_RESPONSE", "Unexpected response from Nexus.")

    try:
        aad = _aad(
            "res",
            body.get("kid", NEXUS_CPW_KID),
            body.get("timestamp", timestamp),
            body.get("request_id", request_id),
            status_code,
        )
        opened = cipher.decrypt(
            base64.b64decode(body["nonce"]),
            base64.b64decode(body["ciphertext"])
            + base64.b64decode(body["tag"]),
            aad,
        )
        result = json.loads(opened)
    except (InvalidTag, KeyError, ValueError, TypeError):
        raise NexusError(
            "INVALID_RESPONSE", "Could not read the response from Nexus."
        )

    if status_code != 200 or result.get("code") != "PASSWORD_CHANGED":
        raise _error_from(result, status_code)

    return result.get("data") or {}
