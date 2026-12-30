import hashlib
import hmac
import os

from rest_framework.exceptions import AuthenticationFailed
from rest_framework.permissions import SAFE_METHODS, BasePermission


# Keep the deployed competition key working until the environment overrides it.
def valid_key(key, *, require_configured=False):
    configured = os.getenv("ADMIN_API_KEY")
    if configured is not None:
        return bool(configured) and hmac.compare_digest(key.encode(), configured.encode())
    if require_configured:
        return False
    return hmac.compare_digest(
        hashlib.sha256(key.encode()).hexdigest(),
        "2555aa62f10136b61d401e01a50c77aa55aa1790d7190fb24c5062c140c42833",
    )


class NetworkPermission(BasePermission):
    require_key = False

    def has_permission(self, request, view):
        if request.method in SAFE_METHODS and not self.require_key:
            return True

        scheme, separator, key = request.headers.get("Authorization", "").partition(" ")
        if (
            not separator
            or scheme.lower() != "bearer"
            or not valid_key(key, require_configured=self.require_key)
        ):
            raise AuthenticationFailed("Invalid or missing admin API key.")
        return True


class AdminPermission(NetworkPermission):
    require_key = True
