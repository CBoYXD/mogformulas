"""Protocol adapters. No user-supplied URLs, follow-up requests, tools, or raw upstream errors."""

import asyncio
import json
import re
from typing import Any
from urllib.parse import urlsplit

import httpx
from pydantic import SecretStr

from src.core.config import TutorSettings
from src.core.exceptions import ApiError, BadRequest
from src.schemas.assistant import Ask, Provider
from src.services.assistant.prompts import conversation, instructions

type Payload = dict[str, Any]
OUTPUT_TOKENS = 2000
MAX_REPLY_BYTES = 2_000_000
API_ROOTS = {
    Provider.OPENAI: 'https://api.openai.com/v1',
    Provider.CLAUDE: 'https://api.anthropic.com/v1',
    Provider.GEMINI: 'https://generativelanguage.googleapis.com/v1beta',
}


class ProviderError(ApiError):
    status_code = 502
    message = 'Сервіс ШІ не відповів. Спробуйте ще раз або змініть модель.'


def api_root(provider: Provider) -> str:
    if provider is not Provider.OLLAMA:
        return API_ROOTS[provider]
    # A Docker deployment may use a private Ollama sidecar. Only the operator sets this.
    host = (TutorSettings().ollama_url or 'http://127.0.0.1:11434').rstrip('/')
    parts = urlsplit(host)
    if (
        parts.scheme not in ('http', 'https')
        or not parts.hostname
        or parts.username
        or parts.password
        or parts.path
        or parts.query
        or parts.fragment
    ):
        raise ProviderError('Перевірте адресу Ollama у конфігурації сервера.')
    return host + '/api'


def headers(provider: Provider, key: SecretStr | None) -> dict[str, str]:
    if provider is Provider.OLLAMA:
        return {}
    if not key:
        raise BadRequest('Потрібен ключ API.')
    secret = key.get_secret_value()
    if provider is Provider.CLAUDE:
        return {'x-api-key': secret, 'anthropic-version': '2023-06-01'}
    if provider is Provider.GEMINI:
        return {'x-goog-api-key': secret}
    return {'Authorization': f'Bearer {secret}'}


async def send(
    provider: Provider,
    key: SecretStr | None,
    path: str,
    body: Payload | None = None,
) -> Payload:
    timeout = 75 if body else 15
    try:
        async with (
            asyncio.timeout(timeout),
            httpx.AsyncClient(timeout=timeout, follow_redirects=False, trust_env=False) as client,
            client.stream(
                'POST' if body else 'GET',
                api_root(provider) + path,
                headers=headers(provider, key),
                json=body,
            ) as response,
        ):
            if response.status_code in (401, 403):
                raise ProviderError('Немає доступу. Перевірте ключ і права на перегляд моделей та запити.')
            if response.status_code == 429:
                raise ProviderError('Ліміт запитів вичерпано. Перевірте квоту або спробуйте пізніше.')
            if response.status_code in (400, 404, 422):
                raise ProviderError('Перевірте доступ до моделі та підтримку фото. Спробуйте іншу модель.')
            if not response.is_success:
                raise ProviderError
            data = bytearray()
            async for chunk in response.aiter_bytes():
                data.extend(chunk)
                if len(data) > MAX_REPLY_BYTES:
                    raise ProviderError
            payload = json.loads(data)
            if not isinstance(payload, dict):
                raise ProviderError
            return payload
    except TimeoutError, httpx.TimeoutException:
        raise ProviderError('Відповідь забарилася. Спробуйте коротше запитання.') from None
    except httpx.HTTPError, ValueError, RecursionError:
        if provider is Provider.OLLAMA:
            raise ProviderError('Перевірте, чи запущено Ollama на сервері та завантажено модель.') from None
        raise ProviderError from None


def items(value: object) -> list[Payload]:
    return [row for row in value if isinstance(row, dict)] if isinstance(value, list) else []


async def models(provider: Provider, key: SecretStr | None) -> list[str]:
    payload = await send(provider, key, '/tags' if provider is Provider.OLLAMA else '/models')
    names: list[str] = []
    for row in items(payload.get('data' if provider in (Provider.OPENAI, Provider.CLAUDE) else 'models')):
        name = row.get('name') if provider in (Provider.GEMINI, Provider.OLLAMA) else row.get('id')
        if not isinstance(name, str):
            continue
        if provider is Provider.GEMINI:
            methods = row.get('supportedGenerationMethods')
            if not isinstance(methods, list) or 'generateContent' not in methods:
                continue
            name = name.removeprefix('models/')
        if provider is Provider.OLLAMA:
            if 'cloud' in name.lower() or row.get('remote_host') or row.get('remote_model'):
                continue
            if not re.fullmatch(r'[\w./:-]{1,160}', name, re.ASCII):
                continue
        elif not re.fullmatch(r'[a-zA-Z0-9][-a-zA-Z0-9.:_]{0,159}', name):
            continue
        if provider is Provider.OPENAI and not re.match(r'^(gpt-|o\d|chatgpt-|ft:)', name):
            continue
        if provider in (Provider.OPENAI, Provider.GEMINI) and any(
            word in name for word in ('-audio', '-realtime', '-image', '-tts', '-live', '-transcribe')
        ):
            continue
        names.append(name)
    if not names:
        raise ProviderError('Немає доступних текстових моделей. Перевірте доступ або встановіть модель.')
    return list(dict.fromkeys(names))[:200]


def generation(provider: Provider, ask: Ask) -> tuple[str, Payload]:
    system = instructions(ask)
    messages: list[Payload] = list(conversation(ask))
    last = messages[-1]
    photo = ask.photo
    if provider is Provider.OPENAI:
        if photo:
            last['content'] = [
                {'type': 'input_text', 'text': last['content']},
                {'type': 'input_image', 'image_url': 'data:image/jpeg;base64,' + photo},
            ]
        return '/responses', {
            'model': ask.model,
            'instructions': system,
            'input': messages,
            'max_output_tokens': OUTPUT_TOKENS,
            'store': False,
        }
    if provider is Provider.CLAUDE:
        if photo:
            last['content'] = [
                {'type': 'image', 'source': {'type': 'base64', 'media_type': 'image/jpeg', 'data': photo}},
                {'type': 'text', 'text': last['content']},
            ]
        return '/messages', {
            'model': ask.model,
            'system': system,
            'messages': messages,
            'max_tokens': OUTPUT_TOKENS,
        }
    if provider is Provider.GEMINI:
        contents: list[Payload] = [
            {'role': 'model' if m['role'] == 'assistant' else 'user', 'parts': [{'text': m['content']}]}
            for m in messages
        ]
        if photo:
            contents[-1]['parts'].append({'inline_data': {'mime_type': 'image/jpeg', 'data': photo}})
        return f'/models/{ask.model}:generateContent', {
            'system_instruction': {'parts': [{'text': system}]},
            'contents': contents,
            'generationConfig': {'maxOutputTokens': OUTPUT_TOKENS},
        }
    if photo:
        last['images'] = [photo]
    return '/chat', {
        'model': ask.model,
        'messages': [{'role': 'system', 'content': system}, *messages],
        'stream': False,
        'options': {'num_predict': OUTPUT_TOKENS},
    }


def reply_text(provider: Provider, data: Payload) -> str:
    texts: list[object]
    if provider is Provider.OPENAI:
        texts = [
            part.get('text')
            for turn in items(data.get('output'))
            if turn.get('type') == 'message'
            for part in items(turn.get('content'))
            if part.get('type') == 'output_text'
        ]
    elif provider is Provider.CLAUDE:
        texts = [part.get('text') for part in items(data.get('content')) if part.get('type') == 'text']
    elif provider is Provider.GEMINI:
        texts = [
            part.get('text')
            for turn in items(data.get('candidates'))[:1]
            if isinstance(turn.get('content'), dict)
            for part in items(turn['content'].get('parts'))
            if not part.get('thought')
        ]
    else:
        message = data.get('message')
        texts = [message.get('content')] if isinstance(message, dict) else []
    reply = '\n'.join(s for s in texts if isinstance(s, str)).strip()
    if not reply:
        raise ProviderError('Модель не повернула текст. Спробуйте уточнити питання або змінити модель.')
    truncated = (
        len(reply) > 12_000
        or data.get('status') == 'incomplete'
        or data.get('stop_reason') == 'max_tokens'
        or data.get('done_reason') == 'length'
        or any(row.get('finishReason') == 'MAX_TOKENS' for row in items(data.get('candidates')))
    )
    if truncated:
        return reply[:12_000] + '\n\nВідповідь скорочено. Попросіть продовжити з останнього кроку.'
    return reply


async def answer(provider: Provider, key: SecretStr | None, ask: Ask) -> str:
    path, body = generation(provider, ask)
    return reply_text(provider, await send(provider, key, path, body))
