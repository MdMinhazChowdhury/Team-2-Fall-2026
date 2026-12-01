"""Regression tests for squatted unverified accounts and last-administrator removal."""

import json
import threading
import time

import pytest
from conftest import mail_token, register, send
from fastapi import HTTPException
from sqlalchemy import func, select
from tasktrack.account_services import AccountService
from tasktrack.adapters import cipher
from tasktrack.db import now
from tasktrack.factories import AccountFactory
from tasktrack.models import Account, Outbox
from tasktrack.security import hasher

SQUATTER_PASSWORD = "squatter password 1"
OWNER_PASSWORD = "owner password 1234"
EMAIL = "owner@example.com"


def credentials(password):
    return {"email": EMAIL, "password": password}


def latest_mail(store):
    # Same ordering assumption as conftest.mail_token: the last row returned is the newest.
    with store() as db:
        mail = list(db.scalars(select(Outbox)))[-1]
        return json.loads(cipher().decrypt(mail.encrypted_payload.encode()))


def outbox_count(store):
    with store() as db:
        return db.scalar(select(func.count()).select_from(Outbox))


def test_registering_a_squatted_address_sends_a_set_password_link(client, store):
    assert send(client, "POST", "/auth/register", credentials(SQUATTER_PASSWORD)).status_code == 202
    squatter_verify_link = mail_token(store, "verify")

    # The owner tries to register the same address with their own password.
    assert send(client, "POST", "/auth/register", credentials(OWNER_PASSWORD)).status_code == 202
    mail = latest_mail(store)
    assert "#reset=" in mail["body"] and "#verify=" not in mail["body"]
    assert mail["subject"] == "TaskTrack: activate your account"

    # The verify link sent for the squatter's password no longer works.
    assert send(client, "POST", "/auth/verify", {"token": squatter_verify_link}).status_code == 400
    assert send(client, "POST", "/auth/login", credentials(SQUATTER_PASSWORD)).status_code == 403

    # Completing the set-password link verifies the address with the owner's password.
    reset = {"token": mail_token(store, "reset"), "password": OWNER_PASSWORD}
    assert send(client, "POST", "/auth/reset", reset).status_code == 200
    with store() as db:
        assert db.scalar(select(Account).where(Account.email == EMAIL)).verified_at is not None
    assert send(client, "POST", "/auth/login", credentials(SQUATTER_PASSWORD)).status_code == 401
    assert send(client, "POST", "/auth/login", credentials(OWNER_PASSWORD)).status_code == 200


def test_resend_verification_never_verifies_an_existing_password(client, store):
    assert send(client, "POST", "/auth/register", credentials(SQUATTER_PASSWORD)).status_code == 202
    first_verify_link = mail_token(store, "verify")

    assert send(client, "POST", "/auth/verification", {"email": EMAIL}).status_code == 202
    assert "#reset=" in latest_mail(store)["body"]
    assert send(client, "POST", "/auth/verify", {"token": first_verify_link}).status_code == 400

    reset = {"token": mail_token(store, "reset"), "password": OWNER_PASSWORD}
    assert send(client, "POST", "/auth/reset", reset).status_code == 200
    assert send(client, "POST", "/auth/login", credentials(OWNER_PASSWORD)).status_code == 200


def test_new_registration_still_gets_a_verification_link(client, store):
    assert send(client, "POST", "/auth/register", credentials(OWNER_PASSWORD)).status_code == 202
    mail = latest_mail(store)
    assert "#verify=" in mail["body"]
    assert "If you didn't create a TaskTrack account" in mail["body"]


def test_verified_accounts_get_no_extra_email(client, store):
    register(client, store, email=EMAIL, password=OWNER_PASSWORD)
    before = outbox_count(store)
    assert send(client, "POST", "/auth/register", credentials(SQUATTER_PASSWORD)).status_code == 202
    assert send(client, "POST", "/auth/verification", {"email": EMAIL}).status_code == 202
    assert outbox_count(store) == before
    assert send(client, "POST", "/auth/login", credentials(OWNER_PASSWORD)).status_code == 200


def promote(store, email):
    with store.begin() as db:
        db.scalar(select(Account).where(Account.email == email)).role = "ADMIN"


def test_sole_admin_cannot_delete_their_own_account(client, store):
    register(client, store, email="admin@example.com", password=OWNER_PASSWORD)
    promote(store, "admin@example.com")
    body = {"current_password": OWNER_PASSWORD, "confirmed": True}

    response = send(client, "DELETE", "/me", body)
    assert response.status_code == 409
    assert "last active administrator" in response.json()["detail"]
    with store() as db:
        assert db.scalar(select(Account).where(Account.email == "admin@example.com"))

    # With a second active admin, self-deletion is allowed again.
    with store.begin() as db:
        db.add(
            AccountFactory().create(
                "second@example.com", hasher.hash(OWNER_PASSWORD), "ADMIN", verified_at=now()
            )
        )
    assert send(client, "DELETE", "/me", body).status_code == 200
    with store() as db:
        assert db.scalar(select(Account).where(Account.email == "admin@example.com")) is None


def add_admin(db, email):
    account = AccountFactory().create(
        email, hasher.hash(OWNER_PASSWORD), "ADMIN", verified_at=now()
    )
    db.add(account)
    return account


@pytest.mark.parametrize("action", ["disable", "delete"])
def test_concurrent_admin_removals_keep_one_active_admin(store, action):
    with store.begin() as db:
        first_id = add_admin(db, "first@example.com").id
        second_id = add_admin(db, "second@example.com").id

    def remove(service, actor, target_id):
        if action == "disable":
            service.set_active(actor, target_id, False)
        else:
            service.delete_account(actor, target_id)

    outcome = {}

    def second_request():
        # The second admin removes the first while the first request is still open.
        with store() as db:
            actor = db.get(Account, second_id)
            try:
                remove(AccountService(db), actor, first_id)
                db.commit()
                outcome["result"] = "removed"
            except HTTPException as error:
                db.rollback()
                outcome["result"] = error.status_code

    with store() as db:
        remove(AccountService(db), db.get(Account, first_id), second_id)
        thread = threading.Thread(target=second_request)
        thread.start()
        time.sleep(0.5)
        # The second request must wait for the first one's admin-row locks.
        assert thread.is_alive()
        db.commit()
    thread.join(timeout=10)
    assert not thread.is_alive()

    assert outcome["result"] == 409
    with store() as db:
        active_admins = db.scalar(
            select(func.count())
            .select_from(Account)
            .where(Account.role == "ADMIN", Account.active.is_(True))
        )
        assert active_admins == 1
        assert db.get(Account, first_id).active is True
