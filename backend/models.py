from pydantic import BaseModel,EmailStr
from sqlmodel import SQLModel,Field
from datetime import datetime,timezone

#this is shared field
class UserBase(SQLModel):
   name: str=Field(min_length=1,max_length=40,index=True)
   email:EmailStr=Field(unique=True,index=True)
   upi_id:str | None=None
   
 # this is what the User table stores or in simple words user schema  
class User(UserBase,table=True):
   id:int | None=Field(default=None,primary_key=True)
   hashed_password:str
   
# this is what user sends to POST /signup route 
class UserSignUp(UserBase):
   password:str=Field(min_length=8,max_length=72)
   
# this is what user sends to POST /login route 
class UserLogin(SQLModel):
   email:EmailStr
   password:str 
   
class UserOut(UserBase):
   id:int
   
class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut
    
#this is request model/schema to update profile set or clear my UPI ID 
class UserUpdate(SQLModel):
   name:str | None=None
   upi_id:str | None=None
   
   
#This is group Model

class Group(SQLModel,table=True):
   id: int | None = Field(default=None, primary_key=True)
   name : str = Field(min_length=1,max_length=40)
   kind : str 
   created_by:int = Field(foreign_key="user.id")
   created_at:datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

   invite_version:int = Field(default=1)#  bumped on "reset link"; tokens with an older version stop working.
   invite_expires_at : datetime | None = None
   
   
   
   
   
   
   
   
   
   
  
  

   

   




   
   

   
   