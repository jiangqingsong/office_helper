import logging
from datetime import datetime, timedelta, timezone

import bcrypt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt
from sqlalchemy.orm import Session

from ..config import FREE_ANALYSIS_LIMIT, JWT_ALGORITHM, JWT_EXPIRE_MINUTES, JWT_SECRET
from ..database import get_db
from ..models import Credit, User

logger = logging.getLogger(__name__)

security = HTTPBearer()


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))


def create_access_token(user_id: int) -> str:
    expire = datetime.now(timezone.utc) + timedelta(minutes=JWT_EXPIRE_MINUTES)
    return jwt.encode({"sub": str(user_id), "exp": expire}, JWT_SECRET, algorithm=JWT_ALGORITHM)


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
) -> User:
    try:
        payload = jwt.decode(credentials.credentials, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user_id = int(payload.get("sub"))
    except (JWTError, ValueError, TypeError):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="无效的认证令牌")

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="用户不存在")
    return user


def get_free_remaining(user: User, db: Session) -> int:
    credit = db.query(Credit).filter(Credit.user_id == user.id).first()
    if not credit:
        return FREE_ANALYSIS_LIMIT
    return max(0, FREE_ANALYSIS_LIMIT - credit.free_used)


def ensure_credits(user: User, db: Session):
    """Raise 402 if user has no free credits remaining."""
    remaining = get_free_remaining(user, db)
    if remaining <= 0:
        raise HTTPException(
            status_code=402,
            detail="免费次数已用完，请购买套餐",
        )
    return remaining


def consume_credit(user: User, db: Session):
    """Deduct one free credit from the user. Must call ensure_credits first."""
    credit = db.query(Credit).filter(Credit.user_id == user.id).first()
    if not credit:
        credit = Credit(user_id=user.id, free_used=0)
        db.add(credit)
        db.flush()
    credit.free_used += 1
    db.commit()
