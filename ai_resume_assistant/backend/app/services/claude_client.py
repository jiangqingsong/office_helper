import json
import logging
import re
import time

from anthropic import Anthropic

from ..config import ANTHROPIC_API_KEY, ANTHROPIC_BASE_URL, CLAUDE_MODEL

logger = logging.getLogger(__name__)

_client_kwargs = {"api_key": ANTHROPIC_API_KEY}
if ANTHROPIC_BASE_URL:
    _client_kwargs["base_url"] = ANTHROPIC_BASE_URL

client = Anthropic(**_client_kwargs)
logger.info("Claude client: model=%s base_url=%s", CLAUDE_MODEL, ANTHROPIC_BASE_URL or "default")


def _get_text(response) -> str:
    """Extract text from response, skipping thinking blocks."""
    for block in response.content:
        if hasattr(block, "text"):
            return block.text
    return ""


def call_claude(system_prompt: str, user_message: str, max_tokens: int = 2048, max_retries: int = 3) -> dict:
    last_error = None

    for attempt in range(max_retries):
        try:
            logger.info("API call attempt %d/%d, input length=%d chars", attempt + 1, max_retries, len(user_message))
            response = client.messages.create(
                model=CLAUDE_MODEL,
                max_tokens=max_tokens,
                system=system_prompt,
                messages=[{"role": "user", "content": user_message}],
            )

            text = _get_text(response)
            if not text:
                logger.warning("API returned empty response (attempt %d/%d)", attempt + 1, max_retries)
                last_error = "API 返回了空响应"
                if attempt < max_retries - 1:
                    time.sleep(2 ** attempt)
                continue
            logger.info("API response received, length=%d chars", len(text))
            result = _parse_json(text)
            if not isinstance(result, dict):
                logger.warning("Parsed result is a %s, expected dict", type(result).__name__)
                last_error = f"返回了{type(result).__name__}而非对象"
                if attempt < max_retries - 1:
                    time.sleep(2 ** attempt)
                continue
            if result.get("error"):
                logger.warning("JSON parse failed (attempt %d/%d), raw head=%s, tail=%s",
                               attempt + 1, max_retries, text[:300], text[-200:])
                last_error = result.get("message", "JSON解析失败")
                if attempt < max_retries - 1:
                    time.sleep(2 ** attempt)
                continue
            return result

        except Exception as e:
            last_error = str(e)
            logger.warning("API call failed (attempt %d/%d): %s", attempt + 1, max_retries, last_error[:200])
            if attempt < max_retries - 1:
                time.sleep(2 ** attempt)

    logger.error("API call failed after %d retries: %s", max_retries, last_error[:200])
    return {
        "error": True,
        "message": f"Claude API 调用失败（已重试{max_retries}次）: {last_error}",
    }


def call_claude_raw(system_prompt: str, user_message: str, max_retries: int = 3) -> str:
    last_error = None

    for attempt in range(max_retries):
        try:
            response = client.messages.create(
                model=CLAUDE_MODEL,
                max_tokens=4096,
                system=system_prompt,
                messages=[{"role": "user", "content": user_message}],
            )
            return _get_text(response)

        except Exception as e:
            last_error = str(e)
            if attempt < max_retries - 1:
                time.sleep(2 ** attempt)

    return f"Error: {last_error}"


def _repair_truncated_json(text: str, start: int) -> dict:
    """Auto-close truncated JSON by counting open/close state and appending missing terminators."""
    in_string = False
    escape = False
    stack = []
    last_non_whitespace = ""

    for ch in text[start:]:
        if ch not in " \t\n\r":
            last_non_whitespace = ch
        if escape:
            escape = False
            continue
        if ch == "\\":
            escape = True
            continue
        if ch == '"' and not in_string:
            in_string = True
        elif ch == '"' and in_string:
            in_string = False
        elif in_string:
            continue
        elif ch in "{[":
            stack.append(ch)
        elif ch == "}":
            if stack and stack[-1] == "{":
                stack.pop()
        elif ch == "]":
            if stack and stack[-1] == "[":
                stack.pop()

    # Build closing suffix: close string first, then brackets in reverse order
    suffix = ""
    if in_string:
        suffix += '"'
    # If text ends after : or , (missing value), add placeholder empty string
    if last_non_whitespace in (":", ","):
        suffix += '""'
    for opener in reversed(stack):
        suffix += "}" if opener == "{" else "]"

    if suffix:
        try:
            return json.loads(text[start:] + suffix)
        except json.JSONDecodeError:
            pass

    raise json.JSONDecodeError("repair failed", text, 0)


def _parse_json(text: str) -> dict:
    text = text.strip()

    # Try to extract from markdown code block
    match = re.search(r"```(?:json)?\s*\n?(.*?)```", text, re.DOTALL)
    if match:
        text = match.group(1).strip()

    # Try direct parse
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        pass

    # raw_decode extracts the first complete JSON value
    decoder = json.JSONDecoder()
    for start_char in ["{", "["]:
        start = text.find(start_char)
        if start == -1:
            continue
        try:
            obj, _ = decoder.raw_decode(text[start:])
            return obj
        except json.JSONDecodeError:
            # Attempt to repair truncated JSON
            try:
                obj = _repair_truncated_json(text, start)
                if isinstance(obj, dict):
                    return obj
            except (json.JSONDecodeError, IndexError):
                pass

    # Last resort: try to escape literal newlines inside strings, then re-parse
    try:
        escaped = re.sub(r'(?<!\\)"([^"]*\n[^"]*)"', lambda m: '"' + m.group(1).replace("\n", "\\n") + '"', text)
        if escaped != text:
            return json.loads(escaped)
    except (json.JSONDecodeError, re.error):
        pass

    return {"error": True, "message": "无法解析 Claude 返回的 JSON", "raw": text[:500]}
