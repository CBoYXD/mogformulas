"""Exchange only the site-issued permit with the configured site."""

import re

import httpx

from src.core.exceptions import BadRequest, Conflict
from src.services.assistant.sessions import Disabled


async def binding(origin: str, permit: str) -> str:
    """Check one short-lived permit with the configured site. No credentials, images or prompts sent."""
    if not re.fullmatch(r'[a-zA-Z0-9_-]{43}', permit):
        raise Disabled
    try:
        async with httpx.AsyncClient(timeout=8, trust_env=False, follow_redirects=False) as client:
            result = await client.post(
                origin + '/api/assistant/consume',
                headers={'X-Mog-Companion': '1'},
                json={'permit': permit},
            )
            if result.status_code == 409:
                raise Conflict('Завершіть змагання перед використанням помічника.')
            if not result.is_success:
                raise BadRequest('Дозвіл сайту прострочено. Спробуйте ще раз.')
            payload = result.json()
            owner = payload.get('binding') if isinstance(payload, dict) else None
            if not isinstance(owner, str) or not re.fullmatch('[a-f0-9]{64}', owner):
                raise Disabled
            return owner
    except httpx.HTTPError, ValueError:
        raise BadRequest(
            'Не вдалося підтвердити доступ. Перевірте адресу сайту й доступ до мережі.'
        ) from None
