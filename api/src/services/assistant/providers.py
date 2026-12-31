"""Protocol adapters for cloud AI providers (OpenRouter Free, OpenAI, Claude, Gemini)."""

import asyncio
import json
import re
from typing import Any

import httpx
from pydantic import SecretStr

from src.core.exceptions import ApiError, BadRequest
from src.schemas.assistant import Ask, Provider
from src.services.assistant.prompts import conversation, instructions

type Payload = dict[str, Any]
OUTPUT_TOKENS = 2000
MAX_REPLY_BYTES = 2_000_000
FREE_ROUTER = 'openrouter/free'
API_ROOTS = {
    Provider.OPENROUTER: 'https://openrouter.ai/api/v1',
    Provider.OPENAI: 'https://api.openai.com/v1',
    Provider.CLAUDE: 'https://api.anthropic.com/v1',
    Provider.GEMINI: 'https://generativelanguage.googleapis.com/v1beta',
}


class ProviderError(ApiError):
    status_code = 502
    message = 'Сервіс ШІ не відповів. Спробуйте ще раз або змініть модель.'


def api_root(provider: Provider) -> str:
    return API_ROOTS[provider]


def headers(provider: Provider, key: SecretStr | None) -> dict[str, str]:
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
        raise ProviderError from None


def items(value: object) -> list[Payload]:
    return [row for row in value if isinstance(row, dict)] if isinstance(value, list) else []


def model_id(provider: Provider, name: object) -> str | None:
    """Validate identifiers from the provider model list."""
    if not isinstance(name, str):
        return None
    if provider is Provider.GEMINI:
        name = name.removeprefix('models/')
    return name if re.fullmatch(r'[a-zA-Z0-9][-a-zA-Z0-9.:_]{0,159}', name) else None


async def models(provider: Provider, key: SecretStr | None) -> list[str]:
    if provider is Provider.OPENROUTER:
        info = await send(provider, key, '/key')
        if not isinstance(info.get('data'), dict):
            raise ProviderError
        return [FREE_ROUTER]
    payload = await send(provider, key, '/models')
    names: list[str] = []
    for row in items(payload.get('data' if provider in (Provider.OPENAI, Provider.CLAUDE) else 'models')):
        name = model_id(provider, row.get('name' if provider is Provider.GEMINI else 'id'))
        if not name:
            continue
        if provider is Provider.GEMINI:
            methods = row.get('supportedGenerationMethods')
            if not isinstance(methods, list) or 'generateContent' not in methods:
                continue
        if provider is Provider.OPENAI and not re.match(r'^(gpt-|o\d|chatgpt-|ft:)', name):
            continue
        if provider in (Provider.OPENAI, Provider.GEMINI) and any(
            word in name for word in ('-audio', '-realtime', '-image', '-tts', '-live', '-transcribe')
        ):
            continue
        names.append(name)
    if not names:
        raise ProviderError('Немає доступних текстових моделей. Перевірте ключ або доступ.')
    return list(dict.fromkeys(names))[:200]


def generation(provider: Provider, ask: Ask) -> tuple[str, Payload]:
    system = instructions(ask)
    messages: list[Payload] = list(conversation(ask))
    last = messages[-1]
    photo = ask.photo
    if provider is Provider.OPENROUTER:
        if photo:
            last['content'] = [
                {'type': 'text', 'text': last['content']},
                {'type': 'image_url', 'image_url': {'url': 'data:image/jpeg;base64,' + photo}},
            ]
        return '/chat/completions', {
            'model': FREE_ROUTER,
            'messages': [{'role': 'system', 'content': system}, *messages],
            'max_tokens': OUTPUT_TOKENS,
        }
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


def reply_text(provider: Provider, data: Payload) -> str:
    texts: list[object]
    if provider is Provider.OPENROUTER:
        texts = [
            row['message'].get('content')
            for row in items(data.get('choices'))[:1]
            if isinstance(row.get('message'), dict)
        ]
    elif provider is Provider.OPENAI:
        texts = [
            part.get('text')
            for turn in items(data.get('output'))
            if turn.get('type') == 'message'
            for part in items(turn.get('content'))
            if part.get('type') == 'output_text'
        ]
    elif provider is Provider.CLAUDE:
        texts = [part.get('text') for part in items(data.get('content')) if part.get('type') == 'text']
    else:
        texts = [
            part.get('text')
            for turn in items(data.get('candidates'))[:1]
            if isinstance(turn.get('content'), dict)
            for part in items(turn['content'].get('parts'))
            if not part.get('thought')
        ]
    reply = '\n'.join(s for s in texts if isinstance(s, str)).strip()
    if not reply:
        raise ProviderError('Модель не повернула текст. Спробуйте уточнити питання або змінити модель.')
    truncated = (
        len(reply) > 12_000
        or any(row.get('finish_reason') == 'length' for row in items(data.get('choices')))
        or data.get('status') == 'incomplete'
        or data.get('stop_reason') == 'max_tokens'
        or any(row.get('finishReason') == 'MAX_TOKENS' for row in items(data.get('candidates')))
    )
    if truncated:
        return reply[:12_000] + '\n\nВідповідь скорочено. Попросіть продовжити з останнього кроку.'
    return reply


async def answer(provider: Provider, key: SecretStr | None, ask: Ask) -> str:
    path, body = generation(provider, ask)
    return reply_text(provider, await send(provider, key, path, body))
