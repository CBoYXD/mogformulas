"""Loopback provider for Playwright. This factory runs only in the disposable browser test server."""

import asyncio
import os

from cryptography.fernet import Fernet
from fastapi import FastAPI, HTTPException, Request

from src.main import create_app
from src.schemas.assistant import Provider
from src.services.assistant import providers

TEXT = r'**Подвійний кут.** Підставте $a=b=x$ у формулу додавання. $$\cos 2x=\cos^2 x-\sin^2 x.$$'


def app_with_tutor() -> FastAPI:
    site = create_app()
    # Keep the real HTTP adapters, response parsers, and ownership in this test.
    for service in Provider:
        providers.API_ROOTS[service] = f'{os.environ["API_URL"]}/fixture/{service}'
    os.environ['MOG_TUTOR_ENCRYPTION_KEY'] = Fernet.generate_key().decode()

    @site.get('/fixture/openrouter/key')
    async def validate():
        return {'data': {'limit': None}}

    @site.post('/fixture/openrouter/chat/completions')
    async def chat(request: Request):
        if (await request.json())['model'] != 'openrouter/free':
            raise HTTPException(400)
        return {'choices': [{'message': {'content': TEXT}}]}

    @site.get('/fixture/{provider}/models')
    async def models(provider: Provider):
        if provider is Provider.GEMINI:
            return {
                'models': [
                    {'name': 'models/gemini-fixture', 'supportedGenerationMethods': ['generateContent']}
                ]
            }
        return {'data': [{'id': 'gpt-fixture' if provider is Provider.OPENAI else 'claude-fixture'}]}

    @site.post('/fixture/openai/responses')
    async def responses(request: Request):
        payload = await request.json()
        if not payload['input'] or payload['store'] or payload['model'] != 'gpt-fixture':
            raise HTTPException(400)
        await asyncio.sleep(0.35)
        return {'output': [{'type': 'message', 'content': [{'type': 'output_text', 'text': TEXT}]}]}

    @site.post('/fixture/claude/messages')
    async def messages(request: Request):
        if not (await request.json())['messages']:
            raise HTTPException(400)
        return {'content': [{'type': 'text', 'text': TEXT}]}

    @site.post('/fixture/gemini/models/gemini-fixture:generateContent')
    async def gemini(request: Request):
        if not (await request.json())['contents']:
            raise HTTPException(400)
        return {'candidates': [{'content': {'parts': [{'text': TEXT}]}}]}

    return site
