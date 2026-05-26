import logging

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import User
from ..schemas import AuthResponse, UserInfo, UserLoginRequest, UserRegisterRequest
from ..services.auth import (
    create_access_token,
    get_current_user,
    get_free_remaining,
    hash_password,
    verify_password,
)

logger = logging.getLogger(__name__)
router = APIRouter()


@router.post("/auth/register", response_model=AuthResponse)
def register(body: UserRegisterRequest, db: Session = Depends(get_db)):
    if not body.email or not body.password:
        raise HTTPException(status_code=400, detail="邮箱和密码不能为空")
    if len(body.password) < 6:
        raise HTTPException(status_code=400, detail="密码至少6位")

    existing = db.query(User).filter(User.email == body.email).first()
    if existing:
        raise HTTPException(status_code=409, detail="该邮箱已注册")

    user = User(
        email=body.email,
        password_hash=hash_password(body.password),
        name=body.name or body.email.split("@")[0],
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token(user.id)
    logger.info("新用户注册: %s", user.email)
    return AuthResponse(
        token=token,
        user=UserInfo(id=user.id, email=user.email, name=user.name, free_remaining=get_free_remaining(user, db)),
    )


@router.post("/auth/login", response_model=AuthResponse)
def login(body: UserLoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == body.email).first()
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(status_code=401, detail="邮箱或密码错误")

    token = create_access_token(user.id)
    return AuthResponse(
        token=token,
        user=UserInfo(id=user.id, email=user.email, name=user.name, free_remaining=get_free_remaining(user, db)),
    )


@router.get("/auth/me", response_model=UserInfo)
def me(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return UserInfo(
        id=user.id,
        email=user.email,
        name=user.name,
        free_remaining=get_free_remaining(user, db),
    )
