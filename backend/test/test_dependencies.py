from types import SimpleNamespace
from unittest.mock import MagicMock

import pytest
from fastapi import HTTPException

from permissions.permissions import require_member


def test_group_does_not_exist():
    session = MagicMock()
    session.get.return_value = None
    current_user = SimpleNamespace(id=1)

    with pytest.raises(HTTPException) as exc:
        require_member(group_id=10, current_user=current_user, session=session)

    assert exc.value.status_code == 404
    assert exc.value.detail == "This group does not exist."
    session.get.assert_called_once()
    session.exec.assert_not_called()


def test_user_is_not_a_member():
    session = MagicMock()
    session.get.return_value = MagicMock()
    session.exec.return_value.first.return_value = None
    current_user = SimpleNamespace(id=1)

    with pytest.raises(HTTPException) as exc:
        require_member(group_id=10, current_user=current_user, session=session)

    assert exc.value.status_code == 403
    assert exc.value.detail == "You are not a member of this group."
    session.get.assert_called_once()
    session.exec.assert_called_once()


def test_user_is_a_member():
    session = MagicMock()
    group = MagicMock()
    membership = MagicMock()
    session.get.return_value = group
    session.exec.return_value.first.return_value = membership
    current_user = SimpleNamespace(id=1)

    result = require_member(group_id=10, current_user=current_user, session=session)

    assert result == (group, membership)
    session.get.assert_called_once()
    session.exec.assert_called_once()
