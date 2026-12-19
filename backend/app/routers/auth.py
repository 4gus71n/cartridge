import threading
import time

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session

from ..config import ADMIN_EMAILS
from ..db import get_db
from ..models import (
    Collection,
    CollectionItem,
    Comment,
    Creator,
    Game,
    GameVersion,
    Like,
    Report,
    Save,
    User,
)
from ..schemas import AuthOut, DeleteAccountIn, LoginIn, SignupIn, UserOut
from ..security import create_token, get_current_user, hash_password, verify_password

router = APIRouter(tags=["auth"])

# Failed logins allowed per window. The per-email cap stops guessing from many IPs.
# ponytail: in memory, so a restart resets it; move to the DB if the API gets >1 process.
LOGIN_WINDOW_S = 15 * 60
MAX_FAILS_PER_IP = 10
MAX_FAILS_PER_EMAIL = 50
_login_lock = threading.Lock()
_login_fails: dict[tuple[str, str], list[float]] = {}


def _user_out(user: User) -> UserOut:
    return UserOut(id=user.id, email=user.email, is_admin=user.is_admin)


@router.post("/auth/signup", response_model=AuthOut)
def signup(payload: SignupIn, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=400, detail="Email already registered")
    user = User(
        email=email,
        password_hash=hash_password(payload.password),
        is_admin=email in ADMIN_EMAILS,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return AuthOut(token=create_token(user.id), user=_user_out(user))


@router.post("/auth/login", response_model=AuthOut)
def login(payload: LoginIn, request: Request, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    # Through the tunnel every client is 127.0.0.1; Cloudflare sets the real IP here.
    ip = request.headers.get("cf-connecting-ip") or (request.client.host if request.client else "")
    limits = {("ip", ip): MAX_FAILS_PER_IP, ("email", email): MAX_FAILS_PER_EMAIL}
    now = time.monotonic()
    with _login_lock:
        for key, times in list(_login_fails.items()):
            _login_fails[key] = [t for t in times if now - t < LOGIN_WINDOW_S]
            if not _login_fails[key]:
                del _login_fails[key]
        if any(len(_login_fails.get(key, [])) >= cap for key, cap in limits.items()):
            raise HTTPException(
                status_code=429,
                detail="Too many failed logins. Try again in 15 minutes.",
                headers={"Retry-After": str(LOGIN_WINDOW_S)},
            )
        # Counted before the slow hash so parallel guesses can't slip past the limit.
        for key in limits:
            _login_fails.setdefault(key, []).append(now)
    user = db.query(User).filter(User.email == email).first()
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    with _login_lock:  # not a failure: take back only this attempt
        for key in limits:
            if now in _login_fails.get(key, []):
                _login_fails[key].remove(now)
    return AuthOut(token=create_token(user.id), user=_user_out(user))


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return _user_out(user)


@router.post("/auth/delete")
def delete_account(
    payload: DeleteAccountIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Permanently delete the caller's account and personal data (password required).

    Removed: email, password hash, likes, saves, collections, comments, creator
    profile. Reports stay (anonymised) so moderation history isn't lost.
    Published games stay up under the license they were submitted with, but are
    detached from the account; versions still waiting for review are rejected.
    """
    if not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Wrong password")
    uid = user.id
    collection_ids = [c.id for c in db.query(Collection.id).filter(Collection.user_id == uid)]
    if collection_ids:
        db.query(CollectionItem).filter(CollectionItem.collection_id.in_(collection_ids)).delete(
            synchronize_session=False
        )
    for model in (Collection, Like, Save, Comment):
        db.query(model).filter(model.user_id == uid).delete(synchronize_session=False)
    db.query(Report).filter(Report.user_id == uid).update({Report.user_id: None}, synchronize_session=False)
    creator = db.query(Creator).filter(Creator.user_id == uid).first()
    if creator is not None:
        db.query(GameVersion).filter(
            GameVersion.creator_id == creator.id,
            GameVersion.status.in_(["checking", "needs_review", "failed_checks"]),
        ).update(
            {GameVersion.status: "rejected", GameVersion.reviewer_note: "creator deleted their account"},
            synchronize_session=False,
        )
        db.query(GameVersion).filter(GameVersion.creator_id == creator.id).update(
            {GameVersion.creator_id: None}, synchronize_session=False
        )
        db.query(Game).filter(Game.creator_id == creator.id).update(
            {Game.creator_id: None}, synchronize_session=False
        )
        db.delete(creator)
    db.delete(user)
    db.commit()
    return {"deleted": True}
