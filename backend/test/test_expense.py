from datetime import date

import pytest
from sqlalchemy import event
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session, SQLModel, create_engine, select

from models import Expense, ExpenseSplit, Group, Member, User


@pytest.fixture
def session():
    engine = create_engine("sqlite://")

    @event.listens_for(engine, "connect")
    def foreign_keys_on(connection, _):
        connection.execute("PRAGMA foreign_keys=ON")

    SQLModel.metadata.create_all(engine)
    with Session(engine) as s:
        s.add(User(id=1, name="Asha", email="asha@example.com", hashed_password="x"))
        s.commit()
        s.add(Group(id=1, name="Room 12", kind="hostel", created_by=1))
        s.commit()
        s.add(Member(id=1, group_id=1, user_id=1, name="Asha", added_by=1))
        s.add(Member(id=2, group_id=1, name="Ravi", added_by=1))
        s.commit()
        yield s


def make_expense(**changes):
    data = dict(group_id=1, description="Dinner", amount_paise=120000, paid_by=1,
                split_type="equal", category="food", date=date(2027, 1, 1), created_by=1)
    data.update(changes)
    return Expense(**data)


def test_expense_and_splits_are_saved(session):
    expense = make_expense()
    session.add(expense)
    session.flush()  # gives expense.id before the commit
    session.add(ExpenseSplit(expense_id=expense.id, member_id=1, amount_paise=60000))
    session.add(ExpenseSplit(expense_id=expense.id, member_id=2, amount_paise=60000))
    session.commit()

    splits = session.exec(select(ExpenseSplit)).all()
    assert sum(s.amount_paise for s in splits) == expense.amount_paise


def test_zero_amount_is_rejected(session):
    session.add(make_expense(amount_paise=0))
    with pytest.raises(IntegrityError):
        session.commit()