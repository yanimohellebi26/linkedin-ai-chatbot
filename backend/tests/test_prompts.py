import pytest
from pydantic import ValidationError

from api.prompts import (
    LANGUAGES,
    MAX_HISTORY,
    MESSAGE_TYPES,
    TONES,
    ChatMessage,
    DraftSettings,
    build_messages,
    build_system_prompt,
    options,
)


@pytest.mark.parametrize("message_type", list(MESSAGE_TYPES))
def test_system_prompt_reflects_message_type_and_length(message_type):
    prompt = build_system_prompt(DraftSettings(message_type=message_type))
    kind = MESSAGE_TYPES[message_type]
    assert kind["label"] in prompt
    assert kind["instructions"] in prompt
    assert f"{kind['max_chars']} caractères au maximum" in prompt


@pytest.mark.parametrize(("account", "limit"), [("gratuit", 200), ("premium", 300)])
def test_invitation_length_depends_on_account(account, limit):
    settings = DraftSettings(message_type="invitation", account=account)
    assert settings.max_chars == limit
    assert f"{limit} caractères au maximum" in build_system_prompt(settings)
    assert DraftSettings(message_type="post", account=account).max_chars == 3000


def test_received_message_only_used_for_replies():
    text = "Seriez-vous disponible jeudi pour en parler ?"
    reply = DraftSettings(message_type="reponse", received_message=f"  {text} ")
    assert f"<message_recu>\n{text}\n</message_recu>" in build_system_prompt(reply)
    assert not reply.missing_received_message
    assert DraftSettings(message_type="reponse").missing_received_message

    other = DraftSettings(message_type="relance", received_message=text)
    assert text not in build_system_prompt(other)
    assert not other.missing_received_message


@pytest.mark.parametrize("tone", list(TONES))
def test_system_prompt_reflects_tone(tone):
    prompt = build_system_prompt(DraftSettings(tone=tone))
    assert TONES[tone]["instructions"] in prompt


@pytest.mark.parametrize("language", list(LANGUAGES))
def test_system_prompt_reflects_language(language):
    prompt = build_system_prompt(DraftSettings(language=language))
    assert f"Langue de rédaction : {LANGUAGES[language]}." in prompt


def test_recipient_and_goal_included_only_when_provided():
    with_context = build_system_prompt(
        DraftSettings(
            recipient="  Data scientist chez Acme, ancienne de l'INSA  ",
            goal="Proposer un café virtuel",
        )
    )
    assert "Destinataire : Data scientist chez Acme, ancienne de l'INSA\n" in (
        with_context
    )
    assert "Objectif : Proposer un café virtuel" in with_context

    blank = build_system_prompt(DraftSettings(recipient="   ", goal=""))
    assert "Destinataire :" not in blank
    assert "Objectif :" not in blank


def test_prompt_forbids_inventing_facts():
    prompt = build_system_prompt(DraftSettings())
    assert "N'invente aucun fait" in prompt
    assert "[nom de l'entreprise]" in prompt


def test_build_messages_puts_system_first_and_keeps_order():
    history = [
        ChatMessage(role="user", content="Rédige une première version."),
        ChatMessage(role="assistant", content="Bonjour Marie, ..."),
        ChatMessage(role="user", content="Plus court."),
    ]
    messages = build_messages(DraftSettings(), history)
    assert messages[0]["role"] == "system"
    assert messages[0]["content"] == build_system_prompt(DraftSettings())
    assert [m["content"] for m in messages[1:]] == [m.content for m in history]


def test_build_messages_truncates_old_history():
    history = [
        ChatMessage(role="user" if i % 2 == 0 else "assistant", content=f"m{i}")
        for i in range(MAX_HISTORY + 7)
    ]
    messages = build_messages(DraftSettings(), history)
    assert len(messages) == MAX_HISTORY + 1
    assert messages[1]["content"] == "m7"
    assert messages[-1]["content"] == f"m{MAX_HISTORY + 6}"


def test_settings_reject_unknown_values():
    with pytest.raises(ValidationError):
        DraftSettings(tone="agressif")
    with pytest.raises(ValidationError):
        DraftSettings(message_type="email")
    with pytest.raises(ValidationError):
        DraftSettings(recipient="x" * 2001)


def test_options_are_all_valid_settings():
    opts = options()
    for item in opts["message_types"]:
        DraftSettings(message_type=item["value"])
        assert item["max_chars"] == MESSAGE_TYPES[item["value"]]["max_chars"]
    for item in opts["accounts"]:
        settings = DraftSettings(account=item["value"])
        assert item["invitation_max_chars"] == settings.max_chars
    for item in opts["tones"]:
        DraftSettings(tone=item["value"])
    for item in opts["languages"]:
        DraftSettings(language=item["value"])
    assert len(opts["message_types"]) == len(MESSAGE_TYPES)
