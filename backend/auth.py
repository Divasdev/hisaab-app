from fastapi.security import OAuth2PasswordBearer,OAuth2PasswordRequestForm

from pwdlib import PasswordHash

from models import User,UserBase,UserLogin,UserOut,UserSignUp

password_hash=PasswordHash.recommended()

def hash_password(
   plain_password:str 
):
   return password_hash.hash(plain_password)


def verify_password(
   plain_password:str,hashed_password :str
):
   return password_hash.verify(plain_password,hashed_password)

