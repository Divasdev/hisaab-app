from fastapi.security import OAuth2PasswordBearer,OAuth2PasswordRequestForm
from pwdlib import PasswordHash
from fastapi import HTTPException,status,APIRouter
from sqlmodel import select

from database import SessionDep,engine
from models import User,UserLogin,UserOut,UserSignUp

router=APIRouter(
   prefix="/auth",
   tags=["Authentication"]
)


password_hash=PasswordHash.recommended()

def hash_password(
   plain_password:str 
):
   return password_hash.hash(plain_password)


def verify_password(
   plain_password:str,hashed_password :str
):
   return password_hash.verify(plain_password,hashed_password)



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
   email=user_in.email
   password=user_in.password
   
   user=session.exec(select(User).where(User.email==email)).first()
   
   if not user or not verify_password(password,user.hashed_password):
      raise HTTPException(
         status_code=status.HTTP_401_UNAUTHORIZED,
         detail="Invalid email or password"
      )
      
   return {"message":f"Welcome back : {user.username}[{user.email}]"}





      
      
   
   
