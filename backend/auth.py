import os 
from dotenv import load_dotenv
from datetime import datetime,timedelta,timezone
import jwt
from typing import Annotated
from fastapi import Depends
from fastapi.security import HTTPBearer,HTTPAuthorizationCredentials
from pwdlib import PasswordHash
from fastapi import HTTPException,status,APIRouter
from sqlmodel import select

from database import SessionDep,engine
from models import User,UserLogin,UserOut,UserSignUp,TokenOut


router=APIRouter(
   prefix="/api/auth",
   tags=["Authentication"]
)



load_dotenv()
SECRET_KEY=os.getenv("SECRET_KEY")
ALGORITHM="HS256"
ACCESS_TOKEN_EXPIRE_MINUTES=int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES","60"))




password_hash=PasswordHash.recommended()

def hash_password(
   plain_password:str 
):
   return password_hash.hash(plain_password)


def verify_password(
   plain_password:str,hashed_password :str
):
   return password_hash.verify(plain_password,hashed_password)

def create_access_token(user_id:int):
   expire=datetime.now(timezone.utc)+timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
   payload={
      "sub": str(user_id),
      "exp":expire,
   }

   return jwt.encode(payload,SECRET_KEY,algorithm=ALGORITHM)


@router.post(
   "/signup",
   response_model=UserOut,
   status_code=status.HTTP_201_CREATED)
def signup(
   user_in:UserSignUp,session:SessionDep
):
   email=user_in.email.lower()
   
   existing = session.exec(select(User).where(
        (User.email == email) | (User.username == user_in.username)
    )).first()
   
   if existing:
      raise HTTPException(
         status_code=status.HTTP_400_BAD_REQUEST,
         detail="Email or Username  already registered.Please log in or use a different email. ",
      )
      
   user=User(
      email=email,
      hashed_password=hash_password(user_in.password),
      username=user_in.username
   )
   session.add(user)
   session.commit()
   session.refresh(user)
   
   return user
   
@router.post(
   "/login",
   status_code=status.HTTP_200_OK
)
def login(
   user_in:UserLogin,
   session:SessionDep
):
   email=user_in.email.lower()
   password=user_in.password
   
   user=session.exec(select(User).where(User.email==email)).first()
   
   if not user or not verify_password(password,user.hashed_password):
      raise HTTPException(
         status_code=status.HTTP_401_UNAUTHORIZED,
         detail="Invalid email or password"
      )
      
   token=create_access_token(user.id)
   return {"access_token":token,"token_type":"bearer"}


bearer_scheme = HTTPBearer()

def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials, Depends(bearer_scheme)],
    session: SessionDep,
) -> User:
    credentials_error = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(credentials.credentials, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = payload.get("sub")
        if user_id is None:
            raise credentials_error
    except jwt.InvalidTokenError:          # bad signature, expired, malformed
        raise credentials_error

    user = session.get(User, int(user_id))
    if user is None:                       # the user was deleted after the token was made
        raise credentials_error
    return user

CurrentUser = Annotated[User, Depends(get_current_user)]


@router.get("/me",response_model=UserOut)
def me(current_user:CurrentUser):
   return current_user


      
      
   
   
