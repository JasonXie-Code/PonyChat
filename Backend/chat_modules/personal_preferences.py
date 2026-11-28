"""Explicit, user-editable preferences scoped to one character and chat mode."""
from .Prompts import PERSONAL_PREFERENCES_TEXT

MODES = {"normal", "galgame", "galgame_lock"}
MAX_PREFERENCE_LENGTH = 4000
SEXUAL_LANGUAGE_STYLES = {"euphemistic", "default", "direct"}


def _scoped_value(settings: dict, field: str, character_id: str, mode: str):
    if not isinstance(settings, dict) or not character_id or mode not in MODES:
        return None
    characters = settings.get(field)
    modes = characters.get(character_id) if isinstance(characters, dict) else None
    return modes.get(mode) if isinstance(modes, dict) else None


def sexual_language_style(settings: dict, character_id: str, mode: str) -> str:
    """Read the typed account / character / mode style, defaulting to default."""
    value = _scoped_value(settings, "sexual_language_style", character_id, mode)
    return value if isinstance(value, str) and value in SEXUAL_LANGUAGE_STYLES else "default"


def sexual_language_style_prompt(settings: dict, character_id: str, mode: str) -> str:
    stored = _scoped_value(settings, "sexual_language_style", character_id, mode)
    if not isinstance(stored, str) or stored not in SEXUAL_LANGUAGE_STYLES:
        return ""
    return PERSONAL_PREFERENCES_TEXT['config_header'] + "\nsexual_language_style: " + stored


def custom_preferences_prompt(settings: dict, character_id: str, mode: str) -> str:
    """The saved free-form preferences interpreted by the normal Agent."""
    value = _scoped_value(settings, "personal_preferences", character_id, mode)
    if not isinstance(value, str) or not value.strip():
        return ""
    return "\n".join((PERSONAL_PREFERENCES_TEXT['config_header'], PERSONAL_PREFERENCES_TEXT['saved_header'],
                      value.strip()[:MAX_PREFERENCE_LENGTH]))


def personal_preferences_prompt(settings: dict, character_id: str, mode: str) -> str:
    """Keep the combined preference block for game and compatibility callers."""
    custom = custom_preferences_prompt(settings, character_id, mode)
    style = sexual_language_style_prompt(settings, character_id, mode)
    if custom and style:
        return custom + "\n" + style.split("\n", 1)[1]
    return custom or style


async def load_personal_preferences_prompt(username: str, character_id: str, mode: str) -> str:
    """Read the exact saved scope, independently of memory and profile sharing."""
    if not username or not character_id or mode not in MODES:
        return ""
    from ..db.database import get_database
    from ..db.settings_dao import SettingsDAO

    settings = await SettingsDAO(get_database()).load_settings(username)
    return personal_preferences_prompt(settings, character_id, mode)
