from pydantic import BaseModel,EmailStr
from sqlmodel import SQLModel,Field
from datetime import datetime,timezone
from sqlalchemy import CheckConstraint,Index,text, Column, JSON
from typing import Literal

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
   __tablename__="groups"   
   id: int | None = Field(default=None, primary_key=True)
   name : str = Field(min_length=1,max_length=40)
   kind : str 
   created_by:int = Field(foreign_key="user.id",index=True)
   created_at:datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

   invite_version:int = Field(default=1)#  bumped on "reset link"; tokens with an older version stop working.
   invite_expires_at : datetime | None = None
   
   __table_args__ = (
    CheckConstraint("kind IN ('hostel', 'flat', 'trip', 'other')"),
)
   
#Member is called an association model.
class Member(SQLModel,table=True):
   __tablename__ = "members"
   id : int | None = Field(default=None,primary_key=True)
   group_id : int = Field(foreign_key="groups.id",index= True)
   user_id : int | None = Field(foreign_key="user.id",default = None , index= True)
   
   name : str = Field(min_length=1,max_length=40)
   role : str = Field(default="member" )
   
   invite_email : str | None=Field(default=None,max_length=254)
   added_by : int = Field( foreign_key="user.id",index= True)
   added_at : datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
   joined_at : datetime | None=None
   removed_at : datetime | None=None 
   

   __table_args__=(
   CheckConstraint(
      "role IN ('admin','member')",
      name="check_valid_role"
   ),
   Index(
      "unique_user_group_id",
      "group_id",
      "user_id",
      unique = True,
      sqlite_where=text("user_id IS NOT NULL")
   )
)
   
   
class Activity(SQLModel,table=True):
   __tablename__="activity"
   
   id : int | None = Field(default=None,primary_key=True)
   group_id : int = Field(foreign_key="groups.id")
   actor_id : int = Field(foreign_key="user.id",index=True)
   type: str = Field(max_length=30)
   
   data : dict = Field(
      default_factory=dict,
      sa_column=Column(JSON, nullable=False)
   )
   
   created_at:datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
   
   __table_args__=(
      Index(
         "ix_activity_group_created",
         "group_id",
         text("created_at DESC")
      ),
   )
   
   
   
   # this are the  request schemas 
   
class MemberCreate(SQLModel):
   name:str =Field(min_length=1,max_length=40)
   email : EmailStr | None=None
      
class MemberOut(SQLModel):
   id: int 
   name : str 
   joined : bool
   invite_email : EmailStr | None = None 
   
   
class GroupCreate(SQLModel):
   name:str =Field(min_length=1,max_length=40)
   kind : Literal['hostel', 'flat', 'trip', 'other']
   members : list[MemberCreate] = Field(default_factory = list)
   
   
   #this is response schema 
   
class GroupOut(SQLModel):
   id : int 
   name : str 
   kind : str 
   
   # this is schema for updating member details 
   
class MemberUpdate(SQLModel):
    name: str | None = Field(
        default=None,
        min_length=1,
        max_length=40
    )
    email: EmailStr | None = None
    role: Literal["admin", "member"] | None = None
   
class GroupUpdate(SQLModel):
    name: str | None = None
    kind: Literal["hostel", "flat", "trip", "other"] | None = None
    
   
   
   
   
 
class Expense(SQLModel,table=True):
   
#    {
#   "id": 21,
#   "group_id": 1,
#   "description": "Dinner at Saravana Bhavan",
#   "amount_paise": 120000,
#   "paid_by": 1,
#   "split_type": "equal",
#   "category": "food",
#   "date": "2026-11-05",
#   "note": "",
#   "created_by": 1,
#   "created_at": "2026-11-05T15:02:11Z",
#   "updated_at": "2026-11-05T15:02:11Z",
#   "splits": [
#     { "member_id": 1, "amount_paise": 30000, "shares": null },
#     { "member_id": 2, "amount_paise": 30000, "shares": null },
#     { "member_id": 3, "amount_paise": 30000, "shares": null },
#     { "member_id": 4, "amount_paise": 30000, "shares": null },
#]
   id : int 
   group_id : int 
   description : str | Field(default=None,min_length=10,max_length=50)
   